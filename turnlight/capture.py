"""Run python FilmLab/turnlight/capture.py Senketsu-07.html [--review]. Review prints private JPEGs as base64."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
import base64,hashlib,io,json,sys

film=Path(sys.argv[1]).resolve()
original=film.read_bytes()
build=hashlib.sha256(original).hexdigest()
assert build=="c7d813567700e48f5ba502e6399a9487f6c8ec4b27846a06ed1a2ed8f0954aef"
hook='F_(W);R.children'
assert original.count(hook.encode())==1
patch="""F_(W);
window.rim={wings:v.scene,mode:{value:0}};
v.scene.traverse(mesh=>{
  if(!mesh.isMesh)return;
  for(const mat of [].concat(mesh.material)){
    if(!mat.isMeshStandardMaterial)continue;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.rimMode=window.rim.mode;
      shader.fragmentShader='uniform float rimMode;\\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',aw.replace(
          '#include <opaque_fragment>',
          `{
            vec3 eye=transformDirectionByInverseViewMatrix(normalize(vViewPosition),viewMatrix);
            float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
            float rear=rimMode==1. ? smoothstep(.25,.85,-eye.z) : smoothstep(.35,1.,-eye.z);
            vec3 light=vec3(.32,.085,.11);
            if(rimMode==2.) light=mix(vec3(.24,.11,.08),light,smoothstep(.65,.95,-eye.z));
            if(rimMode>0.) outgoingLight+=rear*pow(grazing,.7)*light;
          }
          #include <opaque_fragment>`));
    };
    mat.customProgramCacheKey=()=>'wing-turn-light';
  }
});
R.children"""
out=dict(build=build,rows=[],turns=[],errors=[])
with TemporaryDirectory() as tmp,sync_playwright() as p:
    copy=Path(tmp)/film.name
    copy.write_bytes(original.replace(hook.encode(),patch.encode()).replace(b'en.render(Q_,Et),Xa=!1',b'en.render(Q_,Et),window.reviewFrame?.(),Xa=!1'))
    browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
    tab=browser.new_page(viewport={'width':960,'height':540})
    tab.on('pageerror',lambda e:out['errors'].append(str(e)))
    out['chrome']=browser.version
    def load(path):
        tab.goto(path.as_uri())
        tab.evaluate('async()=>{await klk.ready;klk.resize(960,540)}')
    def decode(encoded):
        return np.array(Image.open(io.BytesIO(base64.b64decode(encoded.split(',')[1]))).convert('RGB'))
    def capture(yaw,mode=0,effects=True,wings=True):
        encoded,s=tab.evaluate("""([yaw,mode,effects,wings])=>{
            if(window.rim){
                rim.mode.value=mode;
                rim.wings.traverse(m=>{if(m.isMesh)m.visible=wings});
            }
            const image=klk.capture(170,{yaw,fit:true,effects})
            const s=klk.snapshot()
            return [image,[s.frame,s.yaw,s.effects,s.width,s.height]]
        }""",[yaw,mode,effects,wings])
        assert s==[170,yaw,effects,960,540]
        return decode(encoded)
    load(film)
    control=capture(180)
    load(copy)
    out["gpu"]=tab.evaluate("""()=>{const gl=document.querySelector('#film').getContext('webgl2')
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
    out["controlDifference"]=int(np.sum(np.any(control!=capture(180),axis=2)))
    for yaw in (180,135,225,90,270,0,120,150,165,195,210,240):
        off=capture(yaw,effects=False)
        hidden=capture(yaw,effects=False,wings=False)
        images=[capture(yaw,mode) for mode in range(3)]
        base,rim,trial=images
        restored=capture(yaw)
        mask=np.any(off!=[23,25,41],axis=2)
        wing=np.any(off!=hidden,axis=2)
        scores=[]
        for axis in (0,1):
            for sign in (-1,1):
                def shift(a,k):return np.roll(a,sign*k,axis=axis)
                edge=mask & ~shift(mask,1) & ~shift(mask,3) & shift(mask,-3) & shift(wing,-3)
                def delta(image):
                    light=image @ np.array([.2126,.7152,.0722])
                    return abs(shift(light,-3)-shift(light,3))[edge]
                scores.extend(zip(*(delta(image) for image in images)))
        values=np.array(scores)
        def tint(image):
            change=image[wing].astype(float)-base[wing]
            return round(float(np.mean((change[:,0]+change[:,2])/2-change[:,1])),3)
        row=dict(yaw=yaw,samples=len(values),weak=(values<20).sum(axis=0).tolist(),
                 tint=[tint(image) for image in images],
                 restored=int(np.any(base!=restored,axis=2).sum()),
                 outside=int((np.any(base!=trial,axis=2) & ~wing).sum()))
        out['rows'].append(row)
        print(row,flush=True)
        if '--review' in sys.argv and yaw in (180,135,225):
            buf=io.BytesIO()
            Image.fromarray(np.vstack(images)).resize((640,1080)).save(buf,format='JPEG',quality=96)
            print('JPEG:'+base64.b64encode(buf.getvalue()).decode(),flush=True)
    for mode in (0,2,2,0):
        samples=tab.evaluate("""async mode=>{
            rim.mode.value=mode;
            klk.sample(170,{yaw:0,pitch:0,fit:true,effects:true})
            const tick=()=>new Promise(requestAnimationFrame)
            await tick()
            const samples=[]
            const turn=document.querySelector('#turn')
            turn.click()
            for(;;){
                const ms=await tick(),s=klk.snapshot()
                if(!s.turn||s.frame!==170||s.playing||document.hidden)throw Error('Unexpected state')
                samples.push([+ms.toFixed(3),+s.yaw.toFixed(4)])
                if(s.yaw<samples.at(-2)?.[1])break
                if(ms-samples[0][0]>20000)throw Error('Timeout')
            }
            turn.click()
            
            return samples
        }""",mode)
        out['turns'].append(dict(mode=mode,trace=samples))
        print(mode,len(samples),samples[0],samples[-1],flush=True)
    if '--review' in sys.argv:
        frames=tab.evaluate('''async ()=>{
            rim.mode.value=2;
            klk.sample(170,{yaw:0,pitch:0,fit:true,effects:true})
            const frames=[]
            let goal=0
            window.reviewFrame=()=>{
                if(klk.snapshot().yaw>=goal&&goal<360){
                    frames.push(document.querySelector('#film').toDataURL('image/jpeg',.9))
                    goal+=15
                }
            }
            document.querySelector('#turn').click()
            while(frames.length<24)await new Promise(requestAnimationFrame)
            document.querySelector('#turn').click()
            return frames
        }''')
        tiles=[decode(img)[35:235,285:675] for img in frames]
        sheet=np.vstack([np.hstack(tiles[i:i+4]) for i in range(0,24,4)])
        buf=io.BytesIO()
        Image.fromarray(sheet).save(buf,format='JPEG',quality=94)
        print('JPEG:'+base64.b64encode(buf.getvalue()).decode(),flush=True)
    browser.close()
assert not out['errors'],out['errors']
Path(__file__).with_name('result.json').write_text(json.dumps(out,separators=(',',':')))

"""Run python capture.py path/to/Senketsu-07.html [--review]. Review prints JPEG comparisons as base64."""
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
window.rim={wings:v.scene,strength:{value:0}};
v.scene.traverse(mesh=>{
  if(!mesh.isMesh)return;
  for(const mat of [].concat(mesh.material)){
    if(!mat.isMeshStandardMaterial)continue;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.rimStrength=window.rim.strength;
      shader.fragmentShader='uniform float rimStrength;\\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',aw.replace(
          '#include <opaque_fragment>',
          `{
            vec3 eye=transformDirectionByInverseViewMatrix(normalize(vViewPosition),viewMatrix);
            float rear=smoothstep(.25,.85,-eye.z);
            float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
            outgoingLight+=rimStrength*rear*pow(grazing,.7)*vec3(.32,.085,.11);
          }
          #include <opaque_fragment>`));
    };
    mat.customProgramCacheKey=()=>'wing-rim';
  }
});
R.children"""
out=dict(build=build,rows=[],errors=[])
with TemporaryDirectory() as tmp,sync_playwright() as p:
    copy=Path(tmp)/film.name
    copy.write_bytes(original.replace(hook.encode(),patch.encode()))
    browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
    tab=browser.new_page(viewport={'width':960,'height':540})
    tab.on('pageerror',lambda e:out['errors'].append(str(e)))
    out['chrome']=browser.version
    def load(path):
        tab.goto(path.as_uri())
        tab.evaluate('async()=>{await klk.ready;klk.resize(960,540)}')
    def capture(frame,yaw,effects=True,strength=0,wings=True):
        encoded,s=tab.evaluate("""([frame,yaw,effects,strength,wings])=>{
            if(window.rim){
                rim.strength.value=strength;
                rim.wings.traverse(m=>{if(m.isMesh)m.visible=wings});
            }
            const image=klk.capture(frame,{yaw,fit:true,effects})
            const s=klk.snapshot()
            return [image,[s.frame,s.yaw,s.effects,s.width,s.height]]
        }""",[frame,yaw,effects,strength,wings])
        assert s==[frame,yaw,effects,960,540]
        return np.array(Image.open(io.BytesIO(base64.b64decode(encoded.split(',')[1]))).convert('RGB'))
    load(film)
    control=capture(170,180)
    load(copy)
    out["controlDifference"]=int(np.sum(np.any(control!=capture(170,180),axis=2)))
    for frame in (170,169,171):
        for yaw in (180,0,90,135,225,270):
            off=capture(frame,yaw,False)
            base=capture(frame,yaw)
            candidate=capture(frame,yaw,True,1)
            restored=capture(frame,yaw)
            print(frame,yaw,"restored",np.sum(np.any(base!=restored,axis=2)),flush=True)
            hidden=capture(frame,yaw,False,0,False)
            mask=np.any(off!=[23,25,41],axis=2)
            wing=np.any(off!=hidden,axis=2)
            changed=np.any(base!=candidate,axis=2)
            scores=[]
            for axis in (0,1):
                for sign in (-1,1):
                    def shift(a,k):return np.roll(a,sign*k,axis=axis)
                    edge=mask & ~shift(mask,1) & ~shift(mask,3) & shift(mask,-3)
                    def delta(image):
                        light=image @ np.array([.2126,.7152,.0722])
                        return abs(shift(light,-3)-shift(light,3))[edge]
                    scores.extend(zip(delta(base),delta(candidate),shift(wing,-3)[edge]))
            values=np.array(scores)
            def counts(points):
                return dict(samples=len(points),original=int(np.sum(points[:,0]<20)),rim=int(np.sum(points[:,1]<20)))
            row=dict(frame=frame,yaw=yaw,all=counts(values),wing=counts(values[values[:,2]>0]),
                     restored=int(np.any(base!=restored,axis=2).sum()),changed=int(changed.sum()),outside=int((changed & ~wing).sum()))
            out['rows'].append(row)
            print(row,flush=True)
            if '--review' in sys.argv and frame==170 and yaw in (180,0,135):
                buf=io.BytesIO()
                Image.fromarray(np.vstack([base,candidate])).resize((640,720)).save(buf,format='JPEG',quality=96)
                print('JPEG:'+base64.b64encode(buf.getvalue()).decode(),flush=True)
    browser.close()
assert not out['errors'],out['errors']
Path(__file__).with_name('result.json').write_text(json.dumps(out,indent=2))





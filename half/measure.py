"""Private r09 normal-map trial. Run from DCC with --run after GPU clearance."""
from pathlib import Path
import base64,hashlib,json,sys,os,struct,io
from tempfile import TemporaryDirectory
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
os.environ['TEMP']=os.environ['TMP']=str(root)
film=Path('Senketsu-09.html').resolve()
lead=Path('.dcc/movie/r09/tripo/Lead.glb')
digest=lambda b:hashlib.sha256(b).hexdigest()
payload=lead.read_bytes()
assert digest(payload)=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
assert digest(film.read_bytes())=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
n=struct.unpack_from('<I',payload,12)[0]
doc=json.loads(payload[20:20+n])
normals={doc['textures'][m['normalTexture']['index']]['source'] for m in doc['materials'] if 'normalTexture' in m}
assert normals=={0,3,6}
hashes=[]
for img in doc['images']:
    v=doc['bufferViews'][img['bufferView']]
    start=28+n+v.get('byteOffset',0)
    hashes.append(digest(payload[start:start+v['byteLength']]))
views=[
    (15,0,0,'directed'),(32,30,0,'portrait'),(66,90,8,'orbit'),(112,0,0,'directed'),
    (156,0,0,'directed'),(210,180,12,'orbit'),(259,270,-10,'orbit'),
    (286,0,0,'directed'),(300,22,0,'portrait'),(343,118,8,'orbit')
]
def compare(a,b):
    delta=np.max(np.abs(a.astype(np.int16)-b.astype(np.int16)),axis=2)
    y=(a.astype(float)@np.array([.2126,.7152,.0722]))
    high=y>=np.percentile(y,95)
    stats=lambda d:dict(p99=float(np.percentile(d,99)),peak=int(d.max()),changed8=int((d>=8).sum()),changed32=int((d>=32).sum()),mean=float(d.mean()))
    return dict(full=stats(delta),bright=stats(delta[high]),brightPixels=int(high.sum()),brightCut=float(np.percentile(y,95)))
def browser_capture(pw,trial):
    errors=[]
    with TemporaryDirectory(dir=root,ignore_cleanup_errors=True) as tmp:
        browser=pw.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,
            viewport={'width':1920,'height':1080},device_scale_factor=1,args=['--enable-gpu','--mute-audio'])
        try:
            page=browser.new_page()
            page.on('pageerror',lambda e:errors.append(str(e)))
            init='window.scaleTrial='+json.dumps(trial)+';window.normalHashes='+json.dumps([hashes[i] for i in sorted(normals)])+';'
            page.add_init_script(init+(root/'half.js').read_text()+(root/'probe.js').read_text())
            page.goto(film.as_uri())
            page.wait_for_function('!!window.klk')
            page.evaluate('async()=>{await klk.ready}')
            images=[]
            poses=[]
            for i,(frame,yaw,pitch,mode) in enumerate(views):
                opts=dict(yaw=yaw,pitch=pitch,fit=mode=='orbit',portrait=mode=='portrait',zoom=1,
                    look='auto',effects=True,wind=True,performance=True,scarf=1,pleats=1,hair=1)
                shot=page.evaluate("""([frame,opts])=>{
                    mapProbe.phase(String(frame))
                    const data=klk.capture(frame,opts)
                    const state=klk.snapshot()
                    const gl=document.querySelector('#film').getContext('webgl2')
                    return {data,frame:state.frame,camera:state.camera,fit:state.fit,portrait:state.portrait,
                      error:gl.getError(),width:state.width,height:state.height}
                }""",[frame,opts])
                assert shot['error']==0 and shot['frame']==frame and [shot['width'],shot['height']]==[1920,1080]
                assert shot['portrait']==opts['portrait'] and shot['fit']==opts['fit']
                data=base64.b64decode(shot.pop('data').split(',')[1])
                img=np.asarray(Image.open(io.BytesIO(data)).convert('RGB'))
                images.append(img)
                poses.append(shot)
                print(trial,frame,mode,flush=True)
            resources=page.evaluate("""async()=>{
                const gl=document.querySelector('#film').getContext('webgl2')
                return {entries:await mapProbe.collect(),gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
            }""")
            maps=[]
            for row in resources['entries']:
                sha=row.get('source',{}).get('sha')
                if sha not in hashes:continue
                idx=hashes.index(sha)
                side=2048 if trial and idx in normals else 4096
                assert row['levels']['0'][:2]==[side,side]
                assert len(row['levels'])==(12 if side==2048 else 13)
                assert row['formats']==[32856 if idx%3!=1 else 35907]
                maps.append(dict(id=idx,sha=sha,side=side,levels=len(row['levels']),first=row['step'],
                    bytes=sum(w*h*4 for w,h,f in row['levels'].values()),resizeMS=row['source'].get('resizeMS')))
            assert sorted(x['id'] for x in maps)==list(range(9))
            assert not errors,errors
            return images,dict(poses=poses,maps=maps,gpu=resources['gpu'],browser=browser.browser.version,
                 normalBytes=sum(x['bytes'] for x in maps if x['id'] in normals),leadBytes=sum(x['bytes'] for x in maps))
        finally:
            browser.close()
if __name__=='__main__':
    if sys.argv[1:]!=['--run']:
        print('Dry run: verified HTML and Lead.glb. Normal image indices',sorted(normals))
        sys.exit(0)
    with sync_playwright() as pw:
        original,base=browser_capture(pw,False)
        resized,trial=browser_capture(pw,True)
    assert base['poses']==trial['poses']
    rows=[]
    sheet=Image.new('RGB',(3*440,10*248))
    for i,(a,b) in enumerate(zip(original,resized)):
        row=compare(a,b)
        row.update(frame=views[i][0],mode=views[i][3])
        rows.append(row)
        diff=np.minimum(255,np.abs(a.astype(np.int16)-b.astype(np.int16))*8).astype(np.uint8)
        for col,img in enumerate([a,b,diff]):
            sheet.paste(Image.fromarray(img).resize((440,248),Image.Resampling.LANCZOS),(col*440,i*248))
        y,x=np.unravel_index(np.abs(a.astype(np.int16)-b.astype(np.int16)).max(axis=2).argmax(),a.shape[:2])
        crop=lambda z:Image.fromarray(z).crop((x-128,y-128,x+128,y+128))
        panel=Image.new('RGB',(768,256))
        for col,img in enumerate([a,b,diff]):panel.paste(crop(img),(col*256,0))
        panel.save(root/f'peak-{views[i][0]}.png')
    sheet.save(root/'comparison.png')
    result=dict(filmHash=digest(film.read_bytes()),leadHash=digest(payload),views=views,original=base,trial=trial,rows=rows)
    (root/'result.json').write_text(json.dumps(result,indent=2))
    print(base['normalBytes'],trial['normalBytes'],base['leadBytes'],trial['leadBytes'])
    for row in rows:print(row['frame'],row['full'],row['bright'])

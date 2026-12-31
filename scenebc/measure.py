"""Private r09 normal-map trial. Run from DCC with --run after GPU clearance."""
from pathlib import Path
import os
import base64,hashlib,json,sys,os,struct,io
from tempfile import TemporaryDirectory
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
scripts=Path(__file__).resolve().parent
root=Path(os.environ['PRIVATE_WORK']).resolve()
os.environ['TEMP']=os.environ['TMP']=str(root)
film=Path(os.environ.get('ORIGINAL_HTML','Senketsu-09.html')).resolve()
lead=Path(os.environ.get('LEAD_GLB','.dcc/movie/r09/tripo/Lead.glb'))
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
extra=[(31.5,30,0,'portrait'),(32.5,30,0,'portrait'),(299.5,22,0,'portrait'),(300.5,22,0,'portrait')]
manifest=json.loads((root/'manifest.json').read_text())
assert digest((root/'trial.html').read_bytes())==manifest['trial']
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
            init='window.bc7Trial='+json.dumps(trial=='bc7')+';window.scaleTrial='+json.dumps(trial=='half')+';window.normalHashes='+json.dumps([hashes[i] for i in sorted(normals)])+';'
            page.add_init_script(init+(scripts/'half.js').read_text()+(scripts/'probe.js').read_text())
            page.goto((root/'trial.html').as_uri() if trial=='bc7' else film.as_uri())
            page.wait_for_function('!!window.klk')
            page.evaluate('async()=>{await klk.ready}')
            images=[]
            poses=[]
            for i,(frame,yaw,pitch,mode) in enumerate(views+extra):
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
                side=2048 if trial=='half' and idx in normals else 4096
                assert row['levels']['0'][:2]==[side,side]
                assert len(row['levels'])==(12 if side==2048 else 13)
                compressed=trial=='bc7' and idx in normals
                assert row['formats']==[36492 if compressed else 32856 if idx%3!=1 else 35907],row['formats']
                if compressed:
                    blocks=row['compressed']
                    assert len(blocks)==13
                    for k,block in enumerate(blocks):
                        rec=block['record']
                        pin=next(m for m in manifest['levels'] if m['id']==idx and m['level']==k)
                        assert block['format']==36492 and block['level']==k and block['width']==block['height']==pin['width']
                        assert rec['id']==idx and rec['level']==k and rec['sha']==pin['sha'] and rec['bytes']==pin['bytes']
                    size=sum(block['record']['bytes'] for block in blocks)
                else:size=sum(w*h*4 for w,h,f in row['levels'].values())
                maps.append(dict(id=idx,sha=sha,side=side,levels=len(row['levels']),first=row['step'],
                    format=row['formats'][0],bytes=size,texture=row['id'],uploads=len(row.get('compressed',[])),
                    resizeMS=row['source'].get('resizeMS')))
            assert sorted(x['id'] for x in maps)==list(range(9))
            assert not errors,errors
            return images,dict(poses=poses,maps=maps,gpu=resources['gpu'],browser=browser.browser.version,
                 normalBytes=sum(x['bytes'] for x in maps if x['id'] in normals),leadBytes=sum(x['bytes'] for x in maps))
        finally:
            browser.close()

def temporal(a,b,i,j):
    base=a[j].astype(np.int16)-a[i].astype(np.int16)
    trial=b[j].astype(np.int16)-b[i].astype(np.int16)
    delta=np.abs(base-trial).max(axis=2)
    return dict(frames=[(views+extra)[idx][0] for idx in [i,j]],p99=float(np.percentile(delta,99)),peak=int(delta.max()),
       changed8=int((delta>=8).sum()),changed32=int((delta>=32).sum()))
if __name__=='__main__':
    if sys.argv[1:]!=['--run']:
        print('Dry run: verified HTML, trial and Lead.glb. Normal image indices',sorted(normals))
        sys.exit(0)
    with sync_playwright() as pw:
        original,base=browser_capture(pw,'original')
        half,small=browser_capture(pw,'half')
        compressed,bc7=browser_capture(pw,'bc7')
    assert base['poses']==small['poses']==bc7['poses']
    output=dict(filmHash=digest(film.read_bytes()),leadHash=digest(payload),trialHash=manifest['trial'],
        views=views,extra=extra,original=base,half=small,bc7=bc7,comparisons={})
    for name,frames in [('half',half),('bc7',compressed)]:
        rows=[]
        for i,(a,b) in enumerate(zip(original,frames)):
            row=compare(a,b)
            row.update(frame=(views+extra)[i][0],mode=(views+extra)[i][3])
            rows.append(row)
            if i not in (1,8):continue
            diff=np.minimum(255,np.abs(a.astype(np.int16)-b.astype(np.int16))*8).astype(np.uint8)
            y,x=np.unravel_index(np.abs(a.astype(np.int16)-b.astype(np.int16)).max(axis=2).argmax(),a.shape[:2])
            panel=Image.new('RGB',(768,256))
            for col,img in enumerate([a,b,diff]):
                panel.paste(Image.fromarray(img).crop((x-128,y-128,x+128,y+128)),(col*256,0))
            panel.save(root/f'{name}-peak-{row["frame"]}.png')
        output['comparisons'][name]=dict(rows=rows,transition=[temporal(original,frames,i,j) for i,j in [(10,1),(1,11),(12,8),(8,13)]])
    sheet=Image.new('RGB',(3*440,10*248))
    for i in range(10):
        for col,images in enumerate([original,half,compressed]):
            sheet.paste(Image.fromarray(images[i]).resize((440,248),Image.Resampling.LANCZOS),(col*440,i*248))
    sheet.save(root/'comparison.png')
    (root/'result.json').write_text(json.dumps(output,indent=2))
    print([(row['normalBytes'],row['leadBytes']) for row in [base,small,bc7]])
    for name,rows in output['comparisons'].items():
        print(name,[(r['frame'],r['full']['p99'],r['full']['changed32'],r['bright']['p99']) for r in rows['rows'][:10]])
        print(rows['transition'])

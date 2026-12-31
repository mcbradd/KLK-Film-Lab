from pathlib import Path
import base64,json,os
from playwright.sync_api import sync_playwright
root=Path(os.environ['MARK_WORK']).resolve()
out=Path(os.environ.get('MARK_FRAMES',root/'frames')).resolve()
if os.environ.get('MARK_SKIP_CAPTURE')!='1':
    out.mkdir(exist_ok=True)
    frames=[0,12,13.5,15,36,70.5,100.75,101,169,265,270.375,277,295,297.75,298,300,360]
    modes=['baseline','ankle','constrained','depth']
    cases=[]
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        try:
            page=browser.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            page.goto((root/'Senketsu-09-marks.html').as_uri(),timeout=120000)
            page.evaluate('()=>window.klk.ready')
            for f in frames:
                for probe in ['authored','low']:
                    for mode in modes:
                        result=page.evaluate('''({f,probe,mode})=>{
                           const viewer=window.klk
                           viewer.contact(mode,probe==='low')
                           const png=viewer.capture(f,{fit:false,portrait:false,look:'auto',yaw:0,pitch:0,zoom:1,wind:true,effects:true,performance:true,scarf:1,pleats:1,hair:1})
                           return {png,status:viewer.contactStatus(),state:viewer.snapshot()}
                        }''',dict(f=f,probe=probe,mode=mode))
                        if not result['png'].startswith('data:image/png;base64,'):raise RuntimeError('Missing PNG')
                        name=f'{f}-{probe}-{mode}.png'
                        (out/name).write_bytes(base64.b64decode(result['png'].split(',')[1]))
                        cases.append(dict(frame=f,probe=probe,mode=mode,filename=name,status=result['status'],camera=result['state']['camera']))
                print(f,len(cases),flush=True)
            page.evaluate("()=>window.klk.contact('baseline',false)")
        finally:
            browser.close()
            (out/'receipt.json').write_text(json.dumps(dict(cases=cases,errors=errors),indent=2))
    print('done',len(cases),errors[:3])

from PIL import Image
from scipy.spatial.transform import Rotation
import numpy as np,json,math
root=Path(os.environ['MARK_WORK']).resolve()
p=out
data=json.loads((p/'receipt.json').read_text())
if data['errors'] or len(data['cases'])!=136: raise RuntimeError('Invalid capture receipt')
rows=[]
for case in data['cases']:
    f,v,m=case['frame'],case['probe'],case['mode']
    if m=='baseline':
        original=np.asarray(Image.open(p/case['filename']).convert('RGB')).astype(np.int16)
        continue
    image=np.asarray(Image.open(p/case['filename']).convert('RGB')).astype(np.int16)
    d=np.abs(image-original).max(axis=2)
    h,w=d.shape
    camera=case['camera']
    rotation=Rotation.from_quat(camera['quaternion']).inv()
    scale=h/(2*math.tan(math.radians(camera['fov']/2)))
    mask=np.zeros_like(d,dtype=bool)
    radii=[]
    for mark in case['status']['marks']:
        if not mark['visible']:continue
        pt=rotation.apply(np.asarray(mark['position'])-np.asarray(camera['position']))
        if pt[2]>=-.02:continue
        x,y=w/2-pt[0]*scale/pt[2],h/2+pt[1]*scale/pt[2]
        r=scale*.085/(-pt[2]-.085)+3
        radii.append([round(x,3),round(y,3),round(r,3)])
        x0,x1=max(0,int(x-r)),min(w,math.ceil(x+r))
        y0,y1=max(0,int(y-r)),min(h,math.ceil(y+r))
        if x0<x1 and y0<y1:mask[y0:y1,x0:x1]=True
    in_patch=d[mask]
    on=(d>=3)&mask
    ys,xs=np.nonzero(on)
    box=[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())] if xs.size else []
    rows.append(dict(frame=f,probe=v,mode=m,pixels=int(on.sum()),strong=int(((d>=12)&mask).sum()),peak=int(in_patch.max(initial=0)),outside=int(((d>=3)&~mask).sum()),bounds=box,active=len(radii),centers=radii))

data={'width':w,'height':h,'captures':len(data['cases']),'errors':data['errors'],'rows':[
 [r['frame'],r['probe'],r['mode'],r['pixels'],r['strong'],r['peak'],r['outside'],r['active']] for r in rows]}
(root/'samples.mjs').write_text('export default '+json.dumps(data,separators=(',',':'))+'\n')

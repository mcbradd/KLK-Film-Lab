"""Read-only measurement observer for a disposable copy of the revision 09 viewer."""
from pathlib import Path
import os,sys,json,hashlib,uuid
work=Path('G:/KLK-FilmLab/portrait09')/uuid.uuid4().hex
work.mkdir(parents=True)
for key in ('TEMP','TMP','TMPDIR'):
    os.environ[key]=str(work)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
from playwright.sync_api import sync_playwright
import numpy as np
from PIL import Image
import io,base64
source=Path('Senketsu-09.html').read_bytes()
marker=b'function We(se,{effects:Ce=!0,camera:Ne=n}'
assert source.count(marker)==1
tap=Path(__file__).with_name('probe.js').read_bytes()
viewer=work/'probe.html'
viewer.write_bytes(source.replace(marker,tap+marker))
print(work,flush=True)
def decode(image):
    return np.asarray(Image.open(io.BytesIO(base64.b64decode(image.split(',')[1]))).convert('RGB'))
def stats(mask,plain,full):
    diff=np.abs(full.astype(float)-plain).max(axis=2)
    luma=lambda a:a@np.array([.2126,.7152,.0722])
    def edges(a):
        scores=[]
        light=luma(a)
        for axis in (0,1):
            interior=mask & np.roll(mask,-1,axis) & np.roll(mask,1,axis)
            edges=np.abs(np.roll(light,-1,axis)-np.roll(light,1,axis))
            scores.extend(edges[interior])
        return np.array(scores)
    before,after=edges(plain),edges(full)
    return dict(pixels=int(mask.sum()),changed=int((diff[mask]>=8).sum()),strong=int((diff[mask]>=32).sum()),
        peak=int(diff[mask].max(initial=0)),edgeSamples=len(before),
        before=round(float(before.sum()),3),after=round(float(after.sum()),3))
result=dict(build=hashlib.sha256(source).hexdigest(),rows=[])
with sync_playwright() as p:
    context=p.chromium.launch_persistent_context(str(work/'profile'),channel='chrome',
        viewport={'width':960,'height':540},downloads_path=str(work),
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'cache')])
    tab=context.pages[0]
    errors=[]
    tab.on('pageerror',lambda e:errors.append(str(e)))
    tab.goto(viewer.as_uri())
    tab.evaluate('async()=>{await klk.ready}')
    tab.evaluate('()=>klk.resize(960,540)')
    result['chrome']=context.browser.version
    frames=[6,10,15,30,63,82,101,102,116,153,169,187,209,275,293,298,302,307,310,312,318,333,354]
    if '--blade' in sys.argv:frames=list(range(24,37))
    for f in frames:
        views=[('portrait',y) for y in (0,6,12)] if '--blade' in sys.argv else [('shot',0),('portrait',-12),('portrait',0),('portrait',12)]
        for mode,yaw in views:
            images=tab.evaluate('''([frame,mode,yaw])=>{
                const state=klk.sample(frame,{portrait:mode==="portrait",yaw,effects:true})
                if(state.frame!==frame || !state.render.triangles)throw Error('Missing pose')
                return window.probe()
            }''',[f,mode,yaw])
            full,plain,mask,only,restored,clear=map(decode,images[:-1])

            eye=mask[:,:,0]>127
            face=mask[:,:,1]>127
            restorePeak=int(np.abs(restored.astype(float)-full)[eye|face].max(initial=0))
            unblocked=only[:,:,0]>127
            row=dict(frame=f,mode=mode,yaw=yaw,restorePeak=restorePeak,eye=stats(eye,plain,full),face=stats(face,plain,full),
                unblocked=int(unblocked.sum()),bladeMeshes=images[-1],bladeHidden=int((clear[:,:,0]>127).sum()))
            result['rows'].append(row)

        print(f,max(r['restorePeak'] for r in result['rows'][-4:]),flush=True)
    context.close()
assert not errors,errors
assert all(r['eye']['pixels']<=r['unblocked']+10 for r in result['rows'])
assert max(r['restorePeak'] for r in result['rows'])<8
(work/'metrics.json').write_text(json.dumps(result,indent=2))
Path(__file__).with_name('blade.json' if '--blade' in sys.argv else 'result.json').write_text(json.dumps(result,indent=2)+'\n')

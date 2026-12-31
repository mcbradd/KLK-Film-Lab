"""Compare the local combined review with its unlit control and edge response."""
from pathlib import Path
from tempfile import TemporaryDirectory
import base64, io, json, sys
import numpy as np
from scipy.ndimage import distance_transform_edt
from PIL import Image
from playwright.sync_api import sync_playwright
from shader import apply, BUILD

views = [(170,135,0), (170,180,0), (175,180,15), (170,0,0)]
data = dict(build=BUILD, rows=[], errors=[])
with TemporaryDirectory() as tmp, sync_playwright() as p:
    original = Path(sys.argv[1]).resolve()
    trial = Path(tmp)/'trial.html'
    data['trial'] = apply(original, trial)
    browser = p.chromium.launch(channel='chrome', args=['--enable-gpu','--mute-audio'])
    data['chrome'] = browser.version
    tab = browser.new_page(viewport={'width':1280,'height':720})
    tab.on('pageerror', lambda e: data['errors'].append(str(e)))
    tab.on('console', lambda m: data['errors'].append(m.text[:200]) if m.type=='error' else None)
    def load(path):
        tab.goto(path.as_uri())
        tab.evaluate('async()=>{await klk.ready}')
    def capture(view, mode=2, effects=True, hidden=False):
        image, state = tab.evaluate("""([frame,yaw,pitch,mode,effects,hidden])=>{
            rim.mode.value=mode
            rim.wings.traverse(m=>{if(m.isMesh)m.visible=!hidden})
            const image=klk.capture(frame,{yaw,pitch,fit:true,effects})
            const s=klk.snapshot()
            return [image,[s.frame,s.yaw,s.pitch,s.width,s.height]]
        }""", [*view, mode, effects, hidden])
        assert state == [*view,1280,720], state
        return np.array(Image.open(io.BytesIO(base64.b64decode(image.split(',')[1]))).convert('RGB'))
    load(original)
    reference = [capture(view) for view in views]
    load(trial)
    data['gpu'] = tab.evaluate("""()=>{const gl=document.querySelector('#film').getContext('webgl2')
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
    for view, control in zip(views, reference):
        off = capture(view,0,False)
        hidden = capture(view,0,False,True)
        wing = np.any(off != hidden, axis=2)
        subject = np.any(off != [23,25,41], axis=2)
        interior = distance_transform_edt(wing) >= 5
        images = [capture(view, mode) for mode in (0,2,3)]
        lights = [image @ [.2126,.7152,.0722] for image in images]
        probes = []
        for axis in (0,1):
            for direction in (-1,1):
                def shift(x, k):
                    return np.roll(x, direction*k, axis=axis)
                edge = subject & ~shift(subject,1) & ~shift(subject,3) & shift(subject,-3) & shift(wing,-3)
                probes.extend(zip(*(abs(shift(l,-3)-shift(l,3))[edge] for l in lights)))
        probes = np.array(probes)
        def detail(l):
            horizontal = interior[:,1:] & interior[:,:-1]
            vertical = interior[1:,:] & interior[:-1,:]
            return (abs(np.diff(l,axis=1))[horizontal].mean()+abs(np.diff(l,axis=0))[vertical].mean())/2
        def changed(a,b):
            return int(np.any(a!=b,axis=2).sum())
        row = dict(view=view, samples=len(probes), weak=(probes<20).sum(axis=0).tolist(),
                   interior=int(interior.sum()), luma=[round(l[interior].mean(),2) for l in lights],
                   detail=[round(detail(l),2) for l in lights],
                   control=changed(control,images[1]), restored=changed(images[1],capture(view)),
                   frontDelta=changed(images[1],images[2]) if view[1]==0 else None)
        data['rows'].append(row)
        print(row, flush=True)
        if '--review' in sys.argv:
            buf = io.BytesIO()
            Image.fromarray(np.vstack([image[45:325,375:905] for image in images])).save(buf,format='JPEG',quality=90)
            print('JPEG:'+base64.b64encode(buf.getvalue()).decode(), flush=True)
    browser.close()
assert not data['errors'], data['errors']
Path(__file__).with_name('result.json').write_text(json.dumps(data,indent=2))

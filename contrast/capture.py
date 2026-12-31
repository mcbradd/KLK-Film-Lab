"""Run python capture.py path/to/Senketsu-07.html. No captures leave memory."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
import base64,hashlib,io,json,sys

film=Path(sys.argv[1]).resolve()
out=dict(build=hashlib.sha256(film.read_bytes()).hexdigest(),rows=[],errors=[])
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
    tab=browser.new_page(viewport={'width':960,'height':540})
    tab.on('pageerror',lambda e:out['errors'].append(str(e)))
    tab.goto(film.as_uri())
    tab.evaluate('async()=>{await klk.ready;klk.resize(960,540)}')
    out['chrome']=browser.version
    for frame in (10,101,170,297,298,354):
        for yaw in (0,90,180,270):
            def capture(effects):
                encoded,s=tab.evaluate("""([frame,yaw,effects])=>{
                    const image=klk.capture(frame,{yaw,fit:true,effects})
                    const s=klk.snapshot()
                    return [image,[s.frame,s.yaw,s.effects,s.width,s.height]]
                }""",[frame,yaw,effects])
                assert s==[frame,yaw,effects,960,540]
                return np.array(Image.open(io.BytesIO(base64.b64decode(encoded.split(',')[1]))).convert('RGB'))
            off,on=capture(False),capture(True)
            bg=off[0,0]
            assert np.all(bg==[23,25,41])
            mask=np.any(off!=bg,axis=2)
            y,x=np.where(mask)
            assert len(y) and min(y.min(),x.min(),539-y.max(),959-x.max())>=3
            # Sample a 3 px inset and outset on the four axial normals.
            def contrast(image):
                light=image @ np.array([.2126,.7152,.0722])
                scores=[]
                for axis in (0,1):
                    for sign in (-1,1):
                        def shift(a,k):return np.roll(a,sign*k,axis=axis)
                        edge=mask & ~shift(mask,1) & ~shift(mask,3) & shift(mask,-3)
                        scores.extend(abs(shift(light,-3)-shift(light,3))[edge])
                assert scores
                return dict(samples=len(scores),weak=int(np.sum(np.array(scores)<20)),median=round(float(np.median(scores)),2))
            out['rows'].append(dict(frame=frame,yaw=yaw,off=contrast(off),on=contrast(on)))
        print(frame,flush=True)
    browser.close()
assert not out['errors'],out['errors']
Path(__file__).with_name('result.json').write_text(json.dumps(out,indent=2))

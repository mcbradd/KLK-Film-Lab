from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import base64,json,hashlib
root=Path(os.environ['CUT_WORK']).resolve()
out=root/'frames'
out.mkdir(exist_ok=True)
source=Path(os.environ['CUT_VIEWER']).resolve()
fingerprint=hashlib.sha256(source.read_bytes()).hexdigest()
assert fingerprint=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
views=[('directed',0,0),('rear157',157.5,20),('rear135',135,20)]
cases=[]
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    try:
        page=browser.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.goto(source.as_uri(),timeout=120000)
        page.evaluate('()=>window.klk.ready')
        for f in [101,155,298]:
            for view,yaw,pitch in views:
                for name,frame in [('before',f-.0625),('at',f),('after',f+.0625),('repeat',f)]:
                    result=page.evaluate('''({frame,yaw,pitch})=>{
                      const k=window.klk
                      const png=k.capture(frame,{fit:false,portrait:false,look:'auto',yaw,pitch,zoom:1,wind:true,
                        effects:true,performance:true,scarf:1,pleats:1,hair:1})
                      return {png,state:k.snapshot()}
                    }''',dict(frame=frame,yaw=yaw,pitch=pitch))
                    state=result['state']
                    assert state['frame']==frame and state['effects'] and state['yaw']==yaw and state['pitch']==pitch
                    filename=f'{f}-{view}-{name}.png'
                    (out/filename).write_bytes(base64.b64decode(result['png'].split(',')[1]))
                    cases.append(dict(frame=frame,view=view,name=name,filename=filename,state=state))
            print(f,len(cases),flush=True)
    finally:
        browser.close()
        (out/'receipt.json').write_text(json.dumps(dict(cases=cases,errors=errors,source=fingerprint),indent=2))
print('completed',len(cases),errors[:3])

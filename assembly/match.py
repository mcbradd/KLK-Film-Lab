"""Run in the private folder populated by build.py --controls."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,os,uuid,json,hashlib
import numpy as np
from PIL import Image
root=Path.cwd()
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
for k in ['TEMP','TMP','TMPDIR']:os.environ[k]=str(work)
cases=[(0,0,False),(28.625,0,True),(36,0,False),(54,0,False),(145,0,True),(180,75,False),(285,0,True),(285,180,False),(298,0,False),(298,30,False),(298.5,30,False),(299,0,False),(300,0,False),(354,0,False),(360,0,False),(0,0,False)]
models=['baseline','sky','arm','gaze','chin','review']
out={'size':[1920,1080],'hashes':{},'cases':[]}
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),channel='chrome',headless=True,viewport=dict(width=1920,height=1080),device_scale_factor=1,args=['--mute-audio','--enable-gpu'])
 page=ctx.pages[0]
 out['chrome']=ctx.browser.version
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 for model in models:
  src=root/(model+'.html')
  out['hashes'][model]=hashlib.sha256(src.read_bytes()).hexdigest()
  page.goto(src.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  page.evaluate('klk.resize(1920,1080)')
  for i,case in enumerate(cases):
   img=page.evaluate("""([f,yaw,portrait])=>{
    const src=klk.capture(f,{yaw,pitch:yaw===30?12:0,portrait,zoom:portrait?2.1:1,fit:yaw===180})
    const s=klk.snapshot()
    if(s.width!==1920||Math.abs(s.frame-f)>.001)throw Error('Capture mismatch')
    return src.split(',')[1]
   }""",case)
   (work/f'{model}-{i}.png').write_bytes(base64.b64decode(img))
   assert not errors,errors
  print(model,flush=True)
 ctx.close()
def read(model,i):
 return np.asarray(Image.open(work/f'{model}-{i}.png'),dtype=np.int16)[:,:,:3]
def peak(a,b):return np.max(abs(a-b),axis=2)
for i,(f,yaw,portrait) in enumerate(cases):
 base,sky,arm,gaze,chin,review=[read(k,i) for k in models]
 masks=[peak(base,sky),peak(sky,arm),peak(sky,gaze),peak(sky,chin)]
 actual=peak(base,review)
 independent=np.maximum.reduce(masks)
 residual=peak(review,np.clip(arm+gaze+chin-2*sky,0,255))
 new=(actual>10)&(independent<=10)
 out['cases'].append(dict(frame=f,yaw=yaw,portrait=portrait,individual=[int((m>10).sum()) for m in masks],combined=int((actual>10).sum()),outside=int(new.sum()),peakOutside=int(actual[new].max(initial=0)),sumError=int((residual>10).sum()),maxError=int(residual.max())))
out['restored']={k:int(peak(read(k,0),read(k,len(cases)-1)).max()) for k in models}
(work/'matches.json').write_text(json.dumps(out,indent=2))
print('outside',sum(r['outside'] for r in out['cases']),'sumError',sum(r['sumError'] for r in out['cases']),out['restored'])

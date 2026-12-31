from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np,base64,hashlib,io,json,sys
film=Path(sys.argv[1]).resolve()
digest=hashlib.sha256(film.read_bytes()).hexdigest()
out=dict(build=digest,rows=[],errors=[])
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
 tab=browser.new_page(viewport={'width':960,'height':540})
 tab.on('pageerror',lambda e:out['errors'].append(str(e)))
 tab.goto(film.as_uri())
 tab.evaluate('async()=>{await klk.ready}')
 def capture(opts):
  encoded,frame,phase=tab.evaluate("""opts=>{
    const url=klk.capture(0,{fit:true,effects:false,...opts})
    const s=klk.snapshot();return [url,s.frame,s.phase]
  }""",opts)
  assert frame==0 and phase==opts['windFrame']
  return np.asarray(Image.open(io.BytesIO(base64.b64decode(encoded.split(',')[1])))).astype(np.int16)
 for yaw in (0,90,180,270):
  for phase in (0,40,101,180,285,360):
   opts=dict(yaw=yaw,windFrame=phase,hair=1,scarf=1,pleats=1)
   baseline=capture(opts)
   def diff(x):
    d=np.abs(x-baseline).max(axis=2)
    return [int((d>=8).sum()),int(d.max())]
   row=dict(yaw=yaw,phase=phase)
   for key in ('hair','scarf','pleats'):
    row[key]=diff(capture({**opts,key:0}))
   row['restored']=diff(capture(opts))
   out['rows'].append(row)
  print(yaw,flush=True)
 out['chrome']=browser.version
 browser.close()
Path(__file__).with_name('result.json').write_text(json.dumps(out,indent=2))

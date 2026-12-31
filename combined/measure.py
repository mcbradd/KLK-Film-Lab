"""Measure original 07 and a combined candidate. No frame images are retained."""
from pathlib import Path
import sys,json,hashlib,io,base64,time
from PIL import Image
import numpy as np
from playwright.sync_api import sync_playwright
a,b=[Path(p).resolve() for p in sys.argv[1:3]]
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
assert sha(a)=='c7d813567700e48f5ba502e6399a9487f6c8ec4b27846a06ed1a2ed8f0954aef'
out=dict(source=sha(a),trial=sha(b),runs=[],errors=[],bytes=[a.stat().st_size,b.stat().st_size])
pts=[(0,0,0),(42,0,0),(154,180,0),(155,180,25),(170,135,0),(170,180,0),(175,180,15),(210,225,20),(297,180,15),(298,180,15),(360,0,0),(170,180,0)]
ref={}
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
 out['browser']=browser.version
 for path in [a,b,b,a]:
  tab=browser.new_page(viewport={'width':1280,'height':720})
  tab.on('pageerror',lambda e:out['errors'].append(str(e)))
  tab.on('console',lambda m:out['errors'].append(m.text[:100]) if m.type=='error' else None)
  tab.goto(path.as_uri())
  tab.evaluate('async()=>{await klk.ready}')
  out['renderer']=tab.evaluate("""()=>{const gl=document.querySelector('#film').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
  row=dict(candidate=path==b,views=[])
  for f,y,pitch in pts:
   image=tab.evaluate('([f,y,pitch])=>klk.capture(f,{yaw:y,fit:true,pitch})',[f,y,pitch])
   x=np.array(Image.open(io.BytesIO(base64.b64decode(image.split(',')[1]))).convert('RGB'),dtype=np.int16)
   assert x.shape==(720,1280,3) and x.max()-x.min()>50
   diff=np.abs(x-ref.setdefault((f,y,pitch),x)).max(axis=2)
   row['views'].append([f,y,pitch,int((diff>8).sum()),int(diff.max())])
  row['trace']=tab.evaluate("""async()=>{
   klk.sample(0,{yaw:10,pitch:15,fit:true})
   document.querySelector('#turn').click()
   klk.play()
   const rows=[]
   do {
    const t=await new Promise(requestAnimationFrame),s=klk.snapshot()
    if(document.hidden||!s.turn||s.width!==1280||s.height!==720)throw Error('invalid camera')
    rows.push([t,s.frame,s.yaw,s.render.draws,s.render.triangles])
    if(!s.playing)break
    if(t-rows[0][0]>20000)throw Error('timeout')
   }while(true)
   return rows
  }""")
  print(row['candidate'],len(row['trace']),row['views'],flush=True)
  out['runs'].append(row)
  tab.close()
 browser.close()
assert not out['errors'],out['errors'][:2]
Path(__file__).with_name('result.json').write_text(json.dumps(out,separators=(',',':')))

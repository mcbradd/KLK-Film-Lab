from playwright.sync_api import sync_playwright
from pathlib import Path
import hashlib,json,sys,time
film=Path(sys.argv[1]).resolve()
out=Path(__file__).parent
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu'])
 tab=b.new_page(viewport=dict(width=1280,height=720))
 errors=[]
 tab.on('pageerror',lambda err:errors.append(str(err)))
 t=time.perf_counter()
 tab.goto(film.as_uri())
 tab.evaluate("async()=>{await klk.ready}")
 cold=time.perf_counter()-t
 gpu=tab.evaluate("""()=>{const g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
 rows=[]
 for f in [0,100,101,154,155,180,297,298,360]:
  for yaw in [0,90,180,270,360]:
   img=tab.evaluate('([f,y])=>klk.capture(f,{yaw:y})',[f,yaw])
   shot=tab.evaluate('()=>klk.snapshot().render')
   rows.append(dict(frame=f,yaw=yaw,hash=hashlib.sha256(img.encode()).hexdigest(),**shot))
 print(gpu,len(rows),flush=True)
 runs=[]
 for i in range(3):
  report=tab.evaluate('()=>klk.measure()')
  runs.append(report)
  print(str(report)[:350],flush=True)
 (out/'result.json').write_text(json.dumps(dict(build=hashlib.sha256(film.read_bytes()).hexdigest(),browser=b.version,gpu=gpu,coldSeconds=cold,errors=errors,rows=rows,runs=runs),indent=2))
 b.close()

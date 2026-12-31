"""Run from a scratch checkout with python prime/capture.py PATH_TO_R09_HTML."""
from pathlib import Path
import hashlib, json, sys
from playwright.sync_api import sync_playwright
source=Path(sys.argv[1]).resolve()
out=Path(__file__).resolve().parent
sha=hashlib.sha256(source.read_bytes()).hexdigest()
assert sha=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
script="""async poses=>{
 const step=()=>new Promise(requestAnimationFrame)
 const begin=performance.now()
 for(const f of poses)klk.sample(f)
 klk.sample(0)
 await step()
 await step()
 const before=klk.snapshot()
 const started=performance.now()
 klk.play()
 const rows=[]
 do{
  const stamp=await step(),s=klk.snapshot()
  if(document.hidden||s.fit||!s.effects||s.width!==1920||s.height!==1080)throw Error("Unexpected scene")
  rows.push([Math.round((stamp-started)*1000),+s.frame.toFixed(3),s.render.draws,s.render.triangles])
  if(!s.playing)break
  if(stamp-started>22000)throw Error("Timeout")
 }while(true)
 const gl=document.querySelector('#film').getContext('webgl2')
 const ext=gl.getExtension('WEBGL_debug_renderer_info')
 return {poses,ready:Math.round(begin),prep:Math.round(started-begin),initial:before.frame,rows,
  renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
  timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')}
}"""
def capture():
 trial=[2,66,156,300]
 runs=[]
 errors=[]
 with sync_playwright() as p:
  for poses in [[],trial,trial,[]]:
   b=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
   page=b.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(source.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   data=page.evaluate(script,poses)
   rows=data['rows']
   assert not errors and data['initial']==0 and rows[-1][1]==360
   data['chrome']=b.version
   runs.append(data)
   print(poses,data['prep'],len(rows),[(y[1],round((y[0]-x[0])/1000)) for x,y in zip(rows,rows[1:]) if y[0]-x[0]>50000],flush=True)
   b.close()
   (out/'trace.json').write_text(json.dumps(dict(sha=sha,runs=runs),separators=(',',':')))
if __name__=='__main__':capture()

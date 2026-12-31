"""Run on the disposable glow viewer. Outputs timing and distances only."""
import os,sys,json,hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
viewer=Path(sys.argv[1]).resolve()
sha=hashlib.sha256(viewer.read_bytes()).hexdigest()
assert sha=='e46596abd848087f9ec090435baced54f2be477ff0c6ced5228ef803ef0c63a5'
observe="""
const raf=window.requestAnimationFrame.bind(window)
window.requestAnimationFrame=function(fn){
 if(fn.name!=='Iw')return raf(fn)
 return raf(ts=>{
   window.glowPoint=null
   const start=performance.now()
   fn(ts)
   const stop=performance.now()
   if(!window.tracking||!window.klk)return
   const s=klk.snapshot()
   if(!s.playing)return
   const g=window.glowPoint
   const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))*1000
   tracking.push([ts,start,stop,s.frame,g?distance(g.center,g.marker):null,g?distance(g.center,g.wrist):null])
 })
}
"""
out=dict(sha=sha,runs=[])
for profile,order in enumerate([['authored','peak','late'],['peak','late','authored'],['late','authored','peak']]):
 with sync_playwright() as p,TemporaryDirectory(dir=viewer.parent,ignore_cleanup_errors=True) as tmp:
  b=p.chromium.launch_persistent_context(tmp,channel='chrome',viewport={'width':1920,'height':1080},device_scale_factor=1,args=['--enable-gpu','--mute-audio'])
  page=b.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script(observe)
  page.goto(viewer.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  out['chrome']=b.browser.version
  out['info']=page.evaluate("""()=>{const s=klk.snapshot(),gl=document.querySelector('#film').getContext('webgl2')
  return {width:s.width,height:s.height,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}}""")
  assert out['info']['width']==1920
  for mode in order:
   page.evaluate('mode=>{window.glowMode=mode;klk.reset();klk.sample(0);window.tracking=[]}',mode)
   page.keyboard.press('Space')
   page.wait_for_function('tracking.length&&tracking.at(-1)[3]>=20',timeout=5000)
   page.keyboard.press('Space')
   rows=page.evaluate('()=>{const rows=tracking;tracking=null;return rows}')
   assert not errors,errors
   assert rows[0][3]<1 and len(rows)>5 and any(r[4]!=None for r in rows)
   print(mode,len(rows),rows[:1],flush=True)
   out['runs'].append(dict(mode=mode,profile=profile,rows=rows))
  b.close()
(root/'trace.json').write_text(json.dumps(out,separators=(',',':'))+'\n')

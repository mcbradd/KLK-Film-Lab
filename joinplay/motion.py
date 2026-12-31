"""Compare full-clip playback after matching preparation. Use a private local copy."""
import sys,json,hashlib,os,uuid
from pathlib import Path
root=Path.cwd()
for name in ('TEMP','TMP','TMPDIR'):os.environ[name]=str(root)
from playwright.sync_api import sync_playwright
viewer=root/'review.html'
sha=hashlib.sha256(viewer.read_bytes()).hexdigest()
assert sha=='21614ce92d12fd81ad60258d9a6abae2632fe9782b000b40de7455d3afe9328a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
observe="""
const raf=window.requestAnimationFrame.bind(window)
window.requestAnimationFrame=function(fn){
 if(fn.name!=='Iw')return raf(fn)
 return raf(ts=>{
   const start=performance.now()
   fn(ts)
   const stop=performance.now()
   if(!window.tracking||!window.klk)return
   const s=klk.snapshot()
   if(s.playing||(s.frame===360&&tracking.at(-1)?.[3]!==360))tracking.push([ts,start,stop,Math.min(360,s.frame),s.frame,s.yaw,s.fit,s.turn])
 })
}
"""
prepare="""async first=>{
 const idle=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const gl=document.querySelector('#film').getContext('webgl2')
 const begin=performance.now()
 const steps=[]
 for(const pose of [first,66,156,300,0]){
   const start=performance.now()
   klk.sample(pose,{fit:true,yaw:0})
   const end=performance.now()
   const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   gl.flush()
   try{
     while(true){
       const status=gl.clientWaitSync(fence,0,0)
       if(status===gl.ALREADY_SIGNALED||status===gl.CONDITION_SATISFIED)break
       if(status===gl.WAIT_FAILED||performance.now()-start>15000)throw Error('Fence failed')
       await idle()
     }
   }finally{gl.deleteSync(fence)}
   steps.push([pose,start-begin,end-begin,performance.now()-begin])
   await idle()
 }
 await idle()
 window.tracking=[]
 window.addEventListener('keydown',ev=>{window.pressed=[ev.timeStamp,performance.now(),ev.isTrusted]},{once:true,capture:true})
 return {begin,steps,total:performance.now()-begin,frame:klk.snapshot().frame}
}"""
out=dict(sha=sha,runs=[])
with sync_playwright() as p:
 for i,name in enumerate(['review','review']):
  first=2
  viewer=root/(name+'.html')
  profile=work/f'profile-{i}'
  ctx=p.chromium.launch_persistent_context(str(profile),headless=True,channel='chrome',
     viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
     args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
  try:
   page=ctx.pages[0]
   errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script(observe)
   page.goto(viewer.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   out['chrome']=ctx.browser.version
   out['info']=page.evaluate("""()=>{const s=klk.snapshot(),gl=document.querySelector('#film').getContext('webgl2')
   return {width:s.width,height:s.height,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}}""")
   assert out['info']['width']==1920
   prep=page.evaluate(prepare if i else prepare.replace(',{fit:true,yaw:0}',''),first)
   assert prep['frame']==0
   if i:page.evaluate("document.getElementById('turn').click()")
   page.keyboard.press('Space')
   page.wait_for_function('tracking.length&&tracking.at(-1)[3]===360&&!klk.snapshot().playing',timeout=25000)
   rows=page.evaluate('()=>{const rows=tracking;tracking=null;return rows}')
   key=page.evaluate('window.pressed')
   assert not errors,errors
   if i:assert all(a[6] and a[7] for a in rows)
   assert key[2] and rows[0][3]<1 and rows[-1][3]==360
   assert all(a[3]<=b[3] for a,b in zip(rows,rows[1:])),[(a,b) for a,b in zip(rows,rows[1:]) if a[3]>b[3]]
   gaps=[(round(b[0]-a[0],1),round(a[3],1),round(b[3],1)) for a,b in zip(rows,rows[1:]) if b[0]-a[0]>1000/24]
   print(first,round(prep['total'],1),round(rows[0][2]-key[0],1),len(rows),gaps,flush=True)
   out['runs'].append(dict(name=name,build=hashlib.sha256(viewer.read_bytes()).hexdigest(),prep=prep,key=key,rows=rows))
   (work/'motion.json').write_text(json.dumps(out,separators=(',',':')))
  finally:ctx.close()

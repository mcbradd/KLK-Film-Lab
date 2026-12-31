"""Trusted early Play, first callback and independent browser image calibration."""
import os,sys,json,hashlib,base64,uuid
from pathlib import Path
root=Path(__file__).resolve().parent
for key in ('TEMP','TMP','TMPDIR'):os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
viewer=Path(sys.argv[1]).resolve()
sha=hashlib.sha256(viewer.read_bytes()).hexdigest()
assert sha=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
probe="""
const mode=MODE
let pending=false, started=false
const trace=window.trace={rows:[],keys:[],ready:0}
function signal(){
 if(started||!window.klk||klk.snapshot().ready)return
 started=true
 console.debug('early-space')
}
new MutationObserver(signal).observe(document,{subtree:true,childList:true,attributes:true})
window.addEventListener('keydown',e=>{
 if(e.key!==' '||e.repeat)return
 const state=klk.snapshot()
 trace.keys.push([e.timeStamp,performance.now(),e.isTrusted,state.ready,state.playing,state.frame])
 if(['queue','prime','full'].includes(mode)&&!state.ready){
   pending=true
   e.preventDefault()
   e.stopImmediatePropagation()
 }
},{capture:true})
window.addEventListener('klk-ready',()=>{
 trace.ready=performance.now()
 trace.poster=klk.snapshot().frame
 if(!pending)return
 pending=false
 if(mode==='prime'||mode==='full'){
   requestAnimationFrame(()=>{
     trace.prep=performance.now()
     for(const f of mode==='full'?[2,66,156,300]:[2])klk.sample(f)
     klk.sample(0)
     const gl=document.querySelector('#film').getContext('webgl2')
     const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
     gl.flush()
     function settle(){
       const status=gl.clientWaitSync(fence,0,0)
       if(status===gl.TIMEOUT_EXPIRED)return requestAnimationFrame(settle)
       if(status===gl.WAIT_FAILED)throw Error('Fence failed')
       gl.deleteSync(fence)
       trace.fence=performance.now()
       requestAnimationFrame(()=>requestAnimationFrame(()=>{trace.start=performance.now();klk.play()}))
     }
     requestAnimationFrame(settle)
   })
 }else klk.play()
})
const raf=window.requestAnimationFrame.bind(window)
window.requestAnimationFrame=function(fn){
 if(fn.name!=='Iw')return raf(fn)
 return raf(ts=>{
   const start=performance.now()
   fn(ts)
   const end=performance.now()
   const s=klk.snapshot()
   if(s.playing||s.frame===360)trace.rows.push([ts,start,end,s.frame,s.info?.frame??null])
 })
}
"""
out=dict(sha=sha,runs=[])
with sync_playwright() as p:
 for i,mode in enumerate(['prime','full','full','prime','prime','full']):
  profile=work/f'profile-{i}'
  ctx=p.chromium.launch_persistent_context(str(profile),channel='chrome',headless=True,
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
  try:
   page=ctx.pages[0]
   errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script(probe.replace('MODE',json.dumps(mode)))
   cdp=ctx.new_cdp_session(page)
   images=[]
   def capture(evt):
    images.append((evt['metadata']['timestamp']*1000,evt['data']))
    cdp.send('Page.screencastFrameAck',{'sessionId':evt['sessionId']})
   cdp.on('Page.screencastFrame',capture)
   cdp.send('Page.startScreencast',dict(format='jpeg',quality=90,maxWidth=960,maxHeight=540,everyNthFrame=1))
   def press():
    key=dict(key=' ',code='Space',windowsVirtualKeyCode=32,nativeVirtualKeyCode=32)
    cdp.send('Input.dispatchKeyEvent',dict(type='rawKeyDown',**key))
    cdp.send('Input.dispatchKeyEvent',dict(type='keyUp',**key))
   def message(e):
    if e.text=='early-space' and mode!='ready':press()
   page.on('console',message)
   page.goto(viewer.as_uri(),wait_until='domcontentloaded')
   page.evaluate('klk.ready.then(()=>true)')
   page.wait_for_function('trace.rows.length>0',timeout=15000)
   page.wait_for_timeout(1050)
   cdp.send('Page.stopScreencast')
   page.wait_for_function('trace.rows.at(-1)[3]===360&&!klk.snapshot().playing',timeout=25000)
   state=page.evaluate('()=>({trace,playing:klk.snapshot().playing,frame:klk.snapshot().frame,epoch:performance.timeOrigin})')
   t=state['trace']
   assert not errors,errors
   assert len(t['keys'])==1 and t['keys'][0][2]
   assert t['keys'][0][3]==(mode=='ready')
   assert not state['playing'] and state['frame']==360
   assert t['rows'][0][4]<1 and all(a[4]<=b[4] for a,b in zip(t['rows'],t['rows'][1:]))
   folder=work/f'images-{i}'
   folder.mkdir()
   for n,(ts,raw) in enumerate(images):
    elapsed=round(ts-state['epoch']-t['keys'][0][0],2)
    (folder/f'{n:04d}-{elapsed}.jpg').write_bytes(base64.b64decode(raw))
   if i==0:
    reference=work/'reference'
    reference.mkdir()
    for pose in [0]:
     page.evaluate('async frame=>{klk.sample(frame);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))}',pose)
     snap=cdp.send('Page.captureScreenshot',dict(format='jpeg',quality=90,clip=dict(x=0,y=0,width=1920,height=1080,scale=.5)))
     (reference/f'{pose}.jpg').write_bytes(base64.b64decode(snap['data']))
   out['chrome']=ctx.browser.version
   out['runs'].append(dict(mode=mode,**state))
   gaps=[(round(b[0]-a[0],1),round(a[4],1),round(b[4],1)) for a,b in zip(t['rows'],t['rows'][1:]) if b[0]-a[0]>1000/24]
   print(mode,round(t['start']-t['ready'],1),round(t['rows'][0][4],2),len(t['rows']),gaps,flush=True)
   (work/'trace.json').write_text(json.dumps(out,separators=(',',':')))
  finally:ctx.close()

from pathlib import Path
import os,sys,json,hashlib,math
from playwright.sync_api import sync_playwright
root=Path.cwd()
for k in ['TEMP','TMP','TMPDIR']:os.environ[k]=str(root)
url=Path(sys.argv[1]).resolve()
sha=hashlib.sha256(url.read_bytes()).hexdigest()
assert sha=='ca49ddaf7055a63bdc598b4eef566fc1ef565fe45953caebf4a1c259e6ecd8cc'
out=dict(sha=sha,views=[])
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(root/'cache')])
 out['chrome']=browser.version
 for width,height in [(390,844),(844,390)]:
  page=browser.new_page(viewport=dict(width=width,height=height),device_scale_factor=2,has_touch=True,is_mobile=True)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script("""(()=>{
   const play=HTMLMediaElement.prototype.play
   window.media=[]
   HTMLMediaElement.prototype.play=function(...args){
    if(!media.includes(this))media.push(this)
    return play.apply(this,args)
   }
  })()""")
  page.goto(url.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  session=page.context.new_cdp_session(page)
  page.evaluate("""()=>{
   window.buttonEvents=[]
   document.addEventListener('click',e=>buttonEvents.push([e.target.closest('button')?.id??null,e.isTrusted]))
   const canvas=document.querySelector('#film')
   window.events=[]
   for(const name of ['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture']){
    canvas.addEventListener(name,e=>events.push([name,e.pointerId,e.pointerType,e.isTrusted,canvas.hasPointerCapture(e.pointerId)]))
   }
  }""")
  def state():
   return page.evaluate("""async()=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const {frame,playing,yaw,pitch,zoom,fit,portrait,camera,render}=klk.snapshot()
    return {frame,playing,yaw,pitch,zoom,fit,portrait,camera,triangles:render.triangles}
   }""")
  def send(mark,*pts):
   session.send('Input.dispatchTouchEvent',dict(type='touch'+mark,touchPoints=[dict(id=i,x=x,y=y) for i,x,y in pts]))
  def point(i,px,py):
   return (i,round(c['x']+px*c['width']),round(c['y']+py*c['height']))
  def drag(start,end,vert=.0):
   send('Start',point(1,start,.49))
   for i in range(1,9):send('Move',point(1,start+(end-start)*i/8,.49+vert*i/8))
   send('End')
  page.evaluate("""()=>klk.sample(298,{fit:true,zoom:1,yaw:0,pitch:0,look:'auto'})""")
  c=page.locator('#film').bounding_box()
  layout=page.evaluate("""()=>Object.fromEntries(['film','seek','reset','play','fit','portrait'].map(id=>{
    const e=document.getElementById(id),r=e.getBoundingClientRect()
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
    return [id,[r.x,r.y,r.width,r.height,e.contains(hit)]]
  }))""")
  def tap(id):
   r=page.locator('#'+id).bounding_box()
   pt=(3,round(r['x']+r['width']/2),round(r['y']+r['height']/2))
   send('Start',pt)
   send('End')
  def audio():
   return page.evaluate('()=>media.map(a=>({tag:a.tagName,time:a.currentTime,paused:a.paused,muted:a.muted,rate:a.playbackRate}))')
  held=state()
  drag(.22,.39,-.045)
  wrap1=state()
  drag(.67,.41,.045)
  wrap2=state()
  send('Start',point(1,.40,.5))
  send('Start',point(1,.40,.5),point(2,.60,.5))
  for i in range(1,7):send('Move',point(1,.40-.05*i/6,.5),point(2,.60+.05*i/6,.5))
  pinch=state()
  send('End',point(2,.65,.5))
  lift=state()
  send('Move',point(1,.28,.5))
  one=state()
  send('Cancel')
  cancel=state()
  drag(.54,.47)
  recovered=state()
  seek=page.locator('#seek').bounding_box()
  def scrub(n):return (3,round(seek['x']+6+(seek['width']-12)*n/360),round(seek['y']+seek['height']/2))
  send('Start',scrub(298))
  send('Move',scrub(302))
  send('End')
  sought=state()
  tap('reset')
  reset=state()
  page.evaluate("()=>klk.sample(302,{fit:false,portrait:false,zoom:1,yaw:0,pitch:0,look:'auto'})")
  directed=state()
  drag(.60,.43,.07)
  offset=state()
  tap('play')
  firstTap=state()
  page.wait_for_timeout(160)
  retry=not state()['playing']
  audioA=audio()
  page.wait_for_timeout(350)
  audioB=audio()
  resumed=state()
  tap('play')
  frozen=state()
  after=audio()
  page.wait_for_timeout(100)
  later=audio()
  controls=[]
  r=page.locator('#play').bounding_box()
  x=round(r['x']+r['width']/2);y=round(r['y']+r['height']/2)
  for name in ['cancel','outside','return','multitouch']:
   before=state()
   send('Start',(1,x,y))
   if name=='cancel':send('Cancel')
   elif name=='multitouch':
    send('Start',(1,x,y),(2,x+55,y))
    send('End',(2,x+55,y))
    send('End')
   else:
    send('Move',(1,x+50,y))
    if name=='return':send('Move',(1,x,y))
    send('End')
   final=state()
   controls.append([name,before['playing'],final['playing'],before['frame'],final['frame']])
  page.locator('#play').focus()
  page.keyboard.press('Enter')
  keyboard=state()
  page.keyboard.press('Enter')
  keyboardStop=state()

  events=page.evaluate('events')
  report=dict(size=[width,height],layout=layout,held=held,wrap1=wrap1,wrap2=wrap2,pinch=pinch,lift=lift,one=one,cancel=cancel,recovered=recovered,sought=sought,reset=reset,directed=directed,offset=offset,firstTap=firstTap,retry=retry,resumed=resumed,frozen=frozen,audio=[audioA,audioB,after,later],controls=controls,keyboard=keyboard,keyboardStop=keyboardStop,events=events,buttons=page.evaluate("buttonEvents"))
  out['views'].append(report)
  Path('trace.json').write_text(json.dumps(out,indent=2))
  print(width,sought['frame'],reset['frame'],firstTap['playing'],resumed['frame'],frozen['playing'],controls,audioA,audioB,flush=True)
  assert not errors,errors
  page.close()
 browser.close()
Path('samples.mjs').write_text('export default '+json.dumps(out)+'\n')

Path('samples.mjs').write_text('export default '+json.dumps(out)+'\n')

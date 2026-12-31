"""Use the local review.html from this study's builder. No viewer hooks."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,uuid,json,hashlib,math
root=Path.cwd()
for k in ('TEMP','TMP','TMPDIR'):os.environ[k]=str(root)
file=root/'review.html'
sha=hashlib.sha256(file.read_bytes()).hexdigest()
assert sha=='21614ce92d12fd81ad60258d9a6abae2632fe9782b000b40de7455d3afe9328a'
def angle(a,b):return abs((a-b+180)%360-180)
out=dict(sha=sha,views=[])
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--mute-audio'])
 out['chrome']=b.version
 for width,height,touch in [(1920,1080,False),(844,390,True),(390,844,True)]:
  page=b.new_page(viewport=dict(width=width,height=height),device_scale_factor=1,has_touch=touch)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(file.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  c=page.locator('#film').bounding_box()
  session=page.context.new_cdp_session(page)
  def state():
   return page.evaluate("""async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const {frame,playing,yaw,pitch,zoom,fit,camera:{position},render:{triangles}}=klk.snapshot()
    return {frame,playing,yaw,pitch,zoom,fit,position,triangles}}""")
  def drag(a,d,vertical=0):
   x=round(c['x']+a*c['width'])
   y=round(c['y']+.42*c['height'])
   dx=round(d*c['width'])
   dy=round(vertical*c['height'])
   if touch:
    def finger(t,u,v):
     session.send('Input.dispatchTouchEvent',dict(type=t,touchPoints=[] if t=='touchEnd' else [dict(x=u,y=v)]))
    finger('touchStart',x,y)
    for i in range(1,9):finger('touchMove',x+dx*i/8,y+dy*i/8)
    finger('touchEnd',0,0)
   else:
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+dx,y+dy,steps=8)
    page.mouse.up()
  for target in ([7,100,155,180,285,297.75,298,354] if not touch else [7,180,297.75]):
   page.evaluate('f=>klk.sample(f,{fit:true,zoom:1,yaw:0,pitch:0,look:"auto"})',target)
   held=[state()]
   for _ in range(4):
    drag(.68,-.25)
    held.append(state())
   drag(.62,-.18,.07)
   selected=state()
   page.keyboard.press('Space')
   page.wait_for_function('f=>klk.snapshot().frame>=f+2',arg=target,timeout=4000)
   page.keyboard.press('Space')
   resumed=state()
   page.wait_for_timeout(80)
   frozen=state()
   row=dict(size=[width,height],touch=touch,target=target,held=held,selected=selected,resumed=resumed,frozen=frozen)
   out['views'].append(row)
   print(width,target,[round(s['yaw'],2) for s in held],selected['yaw'],resumed['frame'],resumed['yaw'],flush=True)
   (root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
   assert not errors,errors
  page.close()
 b.close()

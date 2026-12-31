from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,os,json,hashlib
root=Path.cwd()
for k in ['TEMP','TMP','TMPDIR']:os.environ[k]=str(root)
out={'views':[]}
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(root/'cache')])
 out['chrome']=b.version
 for width,height in [(390,844),(844,390)]:
  for path in [Path(sys.argv[1]).resolve(),root/'touch.html']:
   page=b.new_page(viewport=dict(width=width,height=height),has_touch=True,is_mobile=True)
   errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(path.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   page.evaluate("()=>{window.taps=[];document.addEventListener('click',e=>{if(e.target.closest('#play'))taps.push(e.isTrusted)},true)}")
   session=page.context.new_cdp_session(page)
   def send(kind,x=0,y=0):
    session.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[] if kind in ['End','Cancel'] else [dict(id=1,x=x,y=y)]))
   def center(id):
    r=page.locator('#'+id).bounding_box()
    return round(r['x']+r['width']/2),round(r['y']+r['height']/2)
   def reset():
    page.evaluate('()=>{klk.sample(298,{fit:true,yaw:0,pitch:0,zoom:1});taps=[]}')
   def state():
    return page.evaluate('()=>{let {frame,playing,yaw}=klk.snapshot();return {frame,playing,yaw,clicks:taps}}')
   v=dict(width=width,sha=hashlib.sha256(path.read_bytes()).hexdigest(),runs=[],seeks=[],controls={})
   x,y=center('film')
   a,h=center('play')
   for delay in [0,90,160,320]:
    reset()
    send('Start',x,y)
    for j in range(1,9):send('Move',x+12*j,y)
    send('End')
    yaw=state()['yaw']
    page.wait_for_timeout(delay)
    send('Start',a,h)
    send('End')
    page.wait_for_timeout(550)
    s=state()
    v['runs'].append(dict(delay=delay,startYaw=yaw,**s))
    if s['playing']:
     send('Start',a,h)
     send('End')
     page.wait_for_timeout(150)
     v['runs'][-1]['pause']=state()
   r=page.locator('#seek').bounding_box()
   def loc(f):return round(r['x']+6+(r['width']-12)*f/360),round(r['y']+r['height']/2)
   for f in [302,294,280,0,360]:
    reset()
    send('Start',*loc(298))
    send('Move',*loc(f))
    send('End')
    page.wait_for_timeout(100)
    v['seeks'].append(dict(target=f,**state()))
   for name in ['cancel','outside','return','mouse','keyboard']:
    reset()
    if name=='mouse':page.mouse.click(a,h)
    elif name=='keyboard':page.locator('#play').press('Enter')
    else:
     send('Start',a,h)
     if name=='cancel':send('Cancel')
     else:
      send('Move',a+50,h)
      if name=='return':send('Move',a,h)
      send('End')
    page.wait_for_timeout(220)
    v['controls'][name]=state()
   assert not errors,errors
   print(width,path.name,[s['playing'] for s in v['runs']],[s['frame'] for s in v['seeks']],[s['playing'] for s in v['controls'].values()],flush=True)
   out['views'].append(v)
   (root/'trace.json').write_text(json.dumps(out,indent=2))
   page.close()
 b.close()

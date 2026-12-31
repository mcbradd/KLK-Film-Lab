"""Exercise the public studio. With --ray, independently count intersections in the local module."""
import re,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

probe="""
 window.checkRays=()=>{
  const clone=camera.clone()
  clone.aspect=1
  clone.updateProjectionMatrix()
  const ray=new T.Raycaster(),p=new T.Vector2()
  let count=0,total=0
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){
   ray.setFromCamera(p.set((i+.5)/128-1,(j+.5)/128-1),clone)
   const hit=ray.intersectObject(beacon,true)[0]
   if(!hit)continue
   total++
   const near=ray.intersectObject(pulse,true)[0]
   if(near&&near.distance<hit.distance)count++
  }
  return [count,total]
 }
"""
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 page=b.new_page(viewport={'width':1200,'height':840},has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
 if '--ray' in sys.argv:
  assert sys.argv[1].startswith('http://127.0.0.1:')
  code=(Path(__file__).resolve().parents[1]/'pulse/pulse.js').read_text('utf8')
  page.route('**/pulse/pulse.js',lambda route:route.fulfill(content_type='text/javascript',body=code.replace(' rebuild();resize()',probe+' rebuild();resize()')))
 url=sys.argv[1].rstrip('/')+'/'
 page.goto(url+'pulse/')
 page.wait_for_function("document.querySelector('#amount').textContent.endsWith('%')")
 def inspect():
  text=page.locator('#info').inner_text()
  count,total,rings=[int(x) for x in re.findall(r'\d+',text.replace(',',''))]
  print(text,flush=True)
  assert 0<=count<=total and count<=rings and total>100
  assert abs(float(page.locator('#amount').inner_text()[:-1])-100*count/total)<.051
  if '--ray' in sys.argv:
   a,z=page.evaluate('window.checkRays()')
   print('CPU',a,z,flush=True)
   assert abs(a-count)<=4 and abs(z-total)<=4
  return count
 initial=inspect()
 def click(label):page.get_by_role('button',name=label,exact=True).click()
 before=page.locator('canvas').screenshot()
 click('Protect silhouette')
 assert page.locator('#amount').inner_text()=='0.0%'
 assert page.locator('canvas').screenshot()!=before
 click('Protect silhouette')
 assert inspect()==initial
 click('Wide')
 assert inspect()>initial
 click('Thin')
 click('Single')
 assert inspect()!=initial
 click('Tilted pair')
 inspect()
 click('Triple')
 canvas=page.locator('canvas')
 canvas.press('ArrowRight')
 assert '37°' in page.locator('#angle').inner_text()
 click('Reset camera')
 assert inspect()==initial
 click('Play pulse')
 page.wait_for_function("Number(document.querySelector('#time').value)>304")
 click('Pause')
 frozen=page.locator('#time').input_value()
 page.wait_for_timeout(180)
 assert frozen==page.locator('#time').input_value()
 click('Resume')
 page.wait_for_function("document.querySelector('#time').value==='317.4'")
 click('Frame 310')
 assert inspect()==initial
 for w,h in [(320,568),(844,390),(390,844)]:
  page.set_viewport_size({'width':w,'height':h})
  page.wait_for_timeout(100)
  assert page.evaluate('document.documentElement.scrollWidth')<=w
  canvas.scroll_into_view_if_needed()
  rect=canvas.bounding_box()
  x=rect['x']+rect['width']/2
  y=rect['y']+rect['height']/2
  session=page.context.new_cdp_session(page)
  for kind,dx in [('touchStart',0),('touchMove',25),('touchMove',62),('touchEnd',0)]:
   session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x+dx,'y':y}]})
  page.wait_for_function("!document.querySelector('#angle').textContent.startsWith('32°')")
  click('Reset camera')
  assert page.locator('#angle').inner_text().startswith('32°')
  session.detach()
 if '--ray' not in sys.argv:
  page.get_by_role('link',name='Compare with the film silhouette').click()
  page.wait_for_selector('nav a[aria-current][href="#waveseat"]')
  page.locator('#demo').click()
  page.wait_for_url(url+'pulse/')
 assert not errors,errors
 b.close()
 print('Pulse controls passed')

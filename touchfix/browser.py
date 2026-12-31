import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 for w,h in [(320,568),(390,844),(844,390)]:
  tab=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
  err=[]
  tab.on('pageerror',lambda e:err.append(str(e)))
  tab.goto(sys.argv[1].rstrip('/')+'/touchfix/')
  s=tab.context.new_cdp_session(tab)
  def move(k,x=0,y=0):
   s.send('Input.dispatchTouchEvent',dict(type='touch'+k,touchPoints=[] if k=='End' else [dict(id=1,x=x,y=y)]))
  tab.locator('#play').scroll_into_view_if_needed()
  if w==390:tab.screenshot(path='private-touch.png')
  assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth")
  r=tab.locator('#seek').bounding_box()
  def point(f):return r['x']+6+(r['width']-12)*f/360,r['y']+22
  move('Start',*point(298))
  move('Move',*point(302))
  move('End')
  assert tab.locator('#seek').input_value()=='302'
  c=tab.locator('canvas').bounding_box()
  y=max(10,c['y']+c['height']-50)
  move('Start',100,y)
  for i in range(1,9):move('Move',100+i*12,y)
  move('End')
  tab.locator('#play').tap()
  tab.wait_for_timeout(180)
  assert tab.locator('#play').inner_text()=='Pause' and '1 tap' in tab.locator('output').inner_text()
  tab.locator('#play').tap()
  assert '2 taps' in tab.locator('output').inner_text()
  tab.locator('#mode').uncheck()
  tab.wait_for_url('**/?native')
  tab.wait_for_load_state()
  assert tab.locator('#seek').input_value()=='298' and not tab.locator('#mode').is_checked()
  tab.locator('#seek').press('ArrowRight')
  assert '299' in tab.locator('output').inner_text()
  print(w,'passed',err)
  assert not err
  tab.close()
 b.close()

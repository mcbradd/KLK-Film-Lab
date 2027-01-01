from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 page=b.new_page(viewport={'width':1440,'height':900})
 issues=[]
 page.on('pageerror',lambda e:issues.append(str(e)))
 page.on('response',lambda r:issues.append(str(r.status)+r.url) if r.status>=400 else None)
 r=page.goto(sys.argv[1].rstrip('/')+'/appendix.html',wait_until='networkidle')
 print(r.status,page.title(),flush=True)
 page.wait_for_selector('nav a',timeout=8000)
 assert '40.3%' in page.locator('#count').inner_text()
 page.locator('#seek').press('ArrowRight')
 assert '15.25' in page.locator('#frame').inner_text()
 page.locator('#seek').press('ArrowLeft')
 page.locator('#cameraLink').click()
 page.wait_for_selector('nav a[aria-current][href="#framing"]')
 page.evaluate('window.scrollTo(0,0)')
 page.screenshot(path='desktop-lab.png')
 cold=b.new_page(viewport={'width':320,'height':800})
 cold.goto(sys.argv[1].rstrip('/')+'/appendix.html#timestamps',wait_until='commit')
 cold.get_by_role('button',name='Test this device').click()
 cold.wait_for_function("document.querySelector('#device output').textContent.includes('Hz')",timeout=12000)
 cold.close()
 expected={p.parent.name for p in Path(__file__).resolve().parent.glob('*/study.json')}
 assert {a.get_attribute('href')[1:] for a in page.locator('nav a').all()}==expected
 resources=page.evaluate("performance.getEntriesByType('resource').map(e=>e.name)")
 assert sum(s.endswith('/catalog.json') for s in resources)==1
 assert not any(s.endswith('/study.json') for s in resources)
 for link in page.locator('nav a').all():
  name=link.get_attribute('href')
  link.click()
  page.wait_for_selector('nav a[aria-current][href="'+name+'"]')
  page.locator('#study .line button').click()
  page.wait_for_function("!document.querySelector('button').disabled",timeout=12000)
  value=page.locator('pre').inner_text()
  print(name,len(value),flush=True)
  try:
   page.wait_for_selector('#plot>div',timeout=5000)
  except Exception:
   print('Chart failure',name,page.url,issues,page.locator('#plot').get_attribute('data-study'),page.locator('#plot').inner_text()[:120],flush=True)
   raise
  assert json.loads(value)
  if name in ('#tempo','#offscreen'):
   chart=page.locator('#plot')
   chart.get_by_label('Compare').select_option('worstPeak' if name=='#tempo' else 'queueMS')
   values=chart.locator('div>span:last-child').all_inner_texts()
   assert values==(['14,006','12,449','12,588','18,983','18,946','19,475'] if name=='#tempo' else ['0.4']*3),values
   page.set_viewport_size({'width':320,'height':640})
   assert chart.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#timestamps':
   box=page.locator('#device')
   page.set_viewport_size({'width':320,'height':700})
   box.get_by_label('Latency hint').select_option('playback')
   box.get_by_role('button').click()
   page.wait_for_function("document.querySelectorAll('#device dd').length===4",timeout=12000)
   assert 'Hz' in box.locator('output').inner_text()
   assert box.evaluate('e=>e.scrollWidth<=e.clientWidth')
   box.screenshot(path='private-clock.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name in ('#arcfix','#wearvis','#finalarm','#deptharm','#affview','#bakearm','#bakeview','#offarm'):
   plot=page.locator('#plot')
   compare=plot.get_by_label('Compare')
   page.set_viewport_size({'width':320,'height':640})
   for key in compare.locator('option').evaluate_all('opts=>opts.map(o=>o.value)'):
    compare.select_option(key)
    assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth && !/NaN|undefined/.test(e.innerText)'),(name,key)
   if name=='#arcfix':
    compare.select_option('strain')
    values=plot.locator(':scope>div>span:last-child')
    assert values.all_inner_texts()==['55.07','48.73','52.72']
    plot.screenshot(path='private-arc.png')
    seek=plot.get_by_label('Fold sample')
    seek.press('ArrowRight')
    assert '298.00390625' in plot.locator('output').inner_text()
    compare.select_option('move')
    seek.press('End')
    assert values.all_inner_texts()==['0','0','0']
   if name=='#bakearm':
    compare.select_option('new')
    assert plot.locator('div>span:last-child').all_inner_texts()==['0','0','0','0','1','1']
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#guardarm':
   assert '297.99999' in page.locator('#plot').inner_text()
   assert '2.2' in page.locator('#plot').inner_text()
  if name in ('#eyetrack','#lids'):
   plot=page.locator('#plot')
   if name=='#eyetrack':
    plot.get_by_label('Glance frame').press('ArrowLeft')
    assert 'Frame 28.5' in plot.inner_text()
   else:
    assert '0 of 635' in plot.inner_text()
    plot.get_by_label('Yaw').select_option('-30')
    assert '635 of 635' in plot.inner_text()
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#eyeview':
   plot=page.locator('#plot')
   plot.get_by_role('button',name='Test offset').click()
   assert '88.8%' in plot.locator('output').inner_text()
   plot.get_by_role('button',name='Front',exact=True).click()
   assert '84.3%' in plot.locator('output').inner_text()
   plot.get_by_label('Head elevation').press('End')
   assert 'beyond grid' in plot.locator('output').inner_text()
   page.set_viewport_size({'width':320,'height':750})
   size=plot.locator('svg').bounding_box()
   plot.locator('svg').click(position={'x':size['width']*36.5/72,'y':size['height']/2})
   assert 'Yaw 0°' in plot.locator('output').inner_text()
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   plot.screenshot(path='private-eyeview.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#surround':
   plot=page.locator('#plot')
   assert 'Original 1.544' in plot.locator('output').inner_text()
   plot.get_by_label('Lamp angle').press('Home')
   assert 'Original 5.130' in plot.locator('output').inner_text()
   plot.get_by_label('Lamp frame').press('Home')
   assert 'Frame 279' in plot.locator('output').inner_text()
  if name in ('#travel','#chinfit'):
   plot=page.locator('#plot')
   if name=='#travel':
    plot.get_by_label('Camera pose').select_option('0')
    assert 'Head 182.7' in plot.locator('output').inner_text()
    plot.get_by_label('Actor pose').select_option('0')
    plot.get_by_label('Camera pose').select_option('2')
    assert 'Head 321.5' in plot.locator('output').inner_text()
   else:
    assert '8.56 mm' in plot.locator('output').inner_text()
    plot.get_by_role('button',name='Frame 285').click()
    plot.get_by_label('Weight trial').select_option('1')
    plot.get_by_label('Chin frame').press('ArrowRight')
    assert '285.25' in plot.locator('output').inner_text()
   page.set_viewport_size({'width':320,'height':740})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   plot.screenshot(path='private-'+name[1:]+'.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#chinshape':
   plot=page.locator('#plot')
   plot.get_by_role('button',name='Frame 49').click()
   assert '300.37' in plot.inner_text()
   plot.get_by_label('Jaw frame').press('ArrowRight')
   assert '49.25' in plot.locator('output').inner_text()
  if name=='#loomphase':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['0','0','52,279']
  if name=='#silktorque':
   plot=page.locator('#plot')
   trials=json.loads(value)['trials']
   assert plot.locator('div>span:last-child').all_inner_texts()==[str(t['frame']) for t in trials]
   assert plot.locator('div>span:first-child').all_inner_texts()==['Point '+str(t['station']) for t in trials]
   assert page.locator('#refs a[href="./silktorque/index.html"]').count()==1
   assert page.locator('#demo[href="./silktorque/"]').is_visible()
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#foldpair':
   plot=page.locator('#plot')
   trials=json.loads(value)['trials']
   displayed=plot.locator('div>span:last-child').all_inner_texts()
   assert len(displayed)==len(trials)==13
   assert all(abs(float(a)-t['oldDepthMM'])<=0.00501 for a,t in zip(displayed,trials))
   assert plot.locator('div>span:first-child').all_inner_texts()==[str(t['liftMM'])+' mm' for t in trials]
   assert page.locator('#refs a[href="./foldpair/index.html"]').count()==1
   assert page.locator('#demo[href="./foldpair/"]').is_visible()
   assert page.locator('#study .line button').inner_text()=='Run test'
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#sleevehair':
   plot=page.locator('#plot')
   trials=json.loads(value)['trials']
   displayed=plot.locator('div>span:last-child').all_inner_texts()
   assert len(displayed)==len(trials)==13
   assert all(abs(float(a)-t['oldOverlapMM'])<=0.00501 for a,t in zip(displayed,trials))
   assert plot.locator('div>span:first-child').all_inner_texts()==[str(t['travelMM'])+' mm' for t in trials]
   assert page.locator('#refs a[href="./sleevehair/index.html"]').count()==1
   assert page.locator('#demo[href="./sleevehair/"]').is_visible()
   assert page.locator('#study .line button').inner_text()=='Run test'
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#inertia':
   plot=page.locator('#plot')
   report=json.loads(value)
   expected_rows=[t['overshootMM'] for kind in ('cloth','hair') for t in report[kind]['trials']]
   displayed=plot.locator('div>span:last-child').all_inner_texts()
   assert len(displayed)==len(expected_rows)==6
   assert all(abs(float(a)-b)<=0.00501 for a,b in zip(displayed,expected_rows))
   assert page.locator('#refs a[href="./inertia/index.html"]').count()==1
   assert page.locator('#demo[href="./inertia/"]').is_visible()
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#bindroll':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['0','123.55','238.69','337.55','0']
   assert page.locator('#refs a[href="./bindroll/index.html"]').count()==1
   assert page.locator('#demo[href="./bindroll/"]').is_visible()
  if name=='#reach':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['0.068','4.21','35.32','0.068']
   assert page.locator('#refs a[href="./reach/index.html"]').count()==1
   assert page.locator('#demo[href="./reach/"]').is_visible()
  if name=='#pairshift':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['14','0','0']
   assert page.locator('#refs a[href="./pairshift/index.html"]').count()==1
   assert page.locator('#demo[href="./pairshift/"]').is_visible()
  if name=='#strandfit':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['123','125','11']
   assert page.locator('#refs a[href="./strandfit/index.html"]').count()==1
   assert page.locator('#demo[href="./strandfit/"]').is_visible()
  if name=='#coverage2026':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['176.88','63.22','5']
   assert page.locator('#refs a[href="./coverage2026/index.html"]').count()==1
   assert page.locator('#demo[href="./coverage2026/"]').is_visible()
  if name=='#clipjoin':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['75','0']
  if name=='#spinclock':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['180','0','0']
  if name=='#lidprecision':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['64','0']
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#rafresume':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['3','15','27','33','45']
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#layerseek':
   plot=page.locator('#plot')
   selector=plot.get_by_label('Obstacle offset')
   page.set_viewport_size({'width':320,'height':640})
   for offset,values in [('0',['10','6','0','10','6','0']),('9.95',['0','0','0','0','0','8']),('10',['0']*6),('12',['0']*6),('40',['0']*6)]:
    selector.select_option(offset)
    assert plot.locator('div>span:last-child').all_inner_texts()==values
    assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
    if offset=='9.95':assert '235' in plot.locator('output').inner_text()
   page.set_viewport_size({'width':1440,'height':900})
  if name in ('#hairfollow','#neck-sanity'):
   plot=page.locator('#plot')
   values=plot.locator('div>span:last-child').all_inner_texts()
   if name=='#hairfollow':
    assert values==['13','4','0'],values
   else:
    assert len(values)==5 and values[1]=='25.45',values
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#precision':
   plot=page.locator('#plot')
   assert plot.locator('div>span:last-child').all_inner_texts()==['301','361','361']
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#tapstudy':
   plot=page.locator('#plot')
   for distance,missed in [('96','24'),('36','16'),('4','0')]:
    plot.get_by_label('Drag distance').select_option(distance)
    assert plot.locator('output').inner_text().startswith(missed+' missed')
  if name=='#assembly':
   plot=page.locator('#plot')
   assert '113,864' in plot.inner_text()
   plot.get_by_label('Captured view').select_option('1')
   assert '28.625' in plot.locator('output').inner_text() and '3,810' in plot.inner_text()
   page.set_viewport_size({'width':320,'height':740})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   plot.screenshot(path='private-assembly.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#worn':
   plot=page.locator('#plot')
   values=plot.locator('div>span:last-child')
   assert values.all_inner_texts()==['63.36','63.36']
   plot.get_by_role('button',name='Start · 7').click()
   assert values.all_inner_texts()==['26.95','0.908']
   plot.get_by_role('button',name='Final · 298').click()
   plot.get_by_label('Movie sample').press('ArrowLeft')
   assert 'Mid · frame 297.9375' in plot.locator('output').inner_text()
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   plot.screenshot(path='private-worn.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#pose':
   plot=page.locator('#plot')
   plot.get_by_label('Compare').select_option('peakAfter')
   assert '58.91' in plot.inner_text()
  if name=='#start':
   plot=page.locator('#plot')
   plot.get_by_label('Compare').select_option('lateCount')
   assert plot.locator('div>span:last-child').all_inner_texts()==['4','0','0','3','4','0']
   plot.get_by_label('Compare').select_option('prepMS')
   assert 'Preparation' in plot.inner_text()
  if name=='#blind':
   plot=page.locator('#plot')
   seek=plot.get_by_label('View angle')
   assert seek.input_value()=='7' and '17.8' in plot.inner_text()
   plot.get_by_label('Switch').select_option('298')
   assert seek.input_value()=='6' and '15.09' in plot.inner_text()
   seek.press('Home')
   assert 'Yaw 0°' in plot.inner_text()
   plot.get_by_role('button',name='Largest change').click()
   assert seek.input_value()=='6'
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   plot.screenshot(path='private-cut.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#reopen':
   plot=page.locator('#plot')
   scrub=plot.get_by_label('Neck sample')
   assert '0.183664' in plot.locator('output').inner_text()
   scrub.press('Home')
   assert '0.190913' in plot.locator('output').inner_text()
   scrub.press('End')
   assert '0.195803' in plot.locator('output').inner_text()
   plot.get_by_role('button',name='Closest gap').click()
   assert scrub.input_value()=='128'
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   plot.screenshot(path='private-neck.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#glow':
   plot=page.locator('#plot')
   values=plot.locator('div>span:last-child')
   assert values.all_inner_texts()==['0','226','226']
   plot.get_by_label('RGB threshold').select_option('32')
   assert values.all_inner_texts()==['0','57','57']
   plot.get_by_label('Sample').select_option('3.5')
   assert values.all_inner_texts()==['57','202','220']
   page.set_viewport_size({'width':320,'height':640})
   assert plot.evaluate('e=>e.scrollWidth<=e.clientWidth')
   plot.screenshot(path='private-ring.png')
   page.set_viewport_size({'width':1440,'height':900})
  if name=='#sleeve':
   joint=page.locator('#joint')
   joint.locator('output').wait_for()
   assert '0.721 overlap' in joint.inner_text()
   length=joint.get_by_label('Length of each piece')
   for _ in range(10):length.press('ArrowLeft')
   assert '109 of 829' in joint.inner_text() and '0.279 gap' in joint.inner_text()
   joint.get_by_label('Sampled pose').press('Home')
   assert 'Frame 155' in joint.inner_text() and '4.312 overlap' in joint.inner_text()
   for w in [320,390,1440]:
    page.set_viewport_size({'width':w,'height':900})
    assert joint.evaluate('e=>e.scrollWidth<=e.clientWidth')
    if w==320:joint.screenshot(path='joint-phone.png')
  if name in ('#poster','#blocks'):
   chart=page.locator('#plot')
   chart.get_by_label('Compare').select_option('overBudget' if name=='#poster' else 'download')
   values=chart.locator('div>span:last-child').all_inner_texts()
   assert values==(['5','0','4','0','5'] if name=='#poster' else ['12.17','53.74']),values
  if name=='#gpu09':
   chart=page.locator('#plot')
   assert [x.inner_text() for x in chart.locator('div>span:last-child').all()]==['0.337','0.877','0.305','0.877']
   for view in ['3','7']:
    chart.get_by_label('Camera and frame').select_option(view)
    chart.get_by_label('Effects').select_option('off')
    values=[x.inner_text() for x in chart.locator('div>span:last-child').all()]
    assert values==(['0.085','0.402','0.073','0.416'] if view=='3' else ['0.059','0.399','0.07','0.416']),values
    chart.get_by_label('Effects').select_option('on')
   page.set_viewport_size({'width':320,'height':620})
   assert chart.evaluate('e=>e.scrollWidth<=e.clientWidth')
   page.set_viewport_size({'width':1440,'height':900})
  if not value.startswith(('{','[')):issues.append(name+value[:100])
 page.locator('#area').select_option(label='Editing & delivery')
 page.wait_for_selector('nav a[aria-current][href="#edit"]')
 assert page.locator('nav a').count()>=5
 page.locator('#area').select_option(value='')
 page.locator('#road summary').click()
 page.locator('#routes a[href="#guides"]').click()
 page.wait_for_selector('nav a[aria-current][href="#guides"]')
 page.set_viewport_size({'width':390,'height':844})
 page.evaluate('window.scrollTo(0,0)')
 page.screenshot(path='phone-lab.png')
 page.locator('#area').select_option(label='Hair & fabric')
 page.wait_for_selector('nav a[aria-current][href="#cloth"]')
 page.locator('#area').select_option(value='')
 assert page.evaluate('document.documentElement.scrollWidth')<=390
 page.locator('#recent a[href="#prop"]').click()
 page.wait_for_selector('nav a[aria-current][href="#prop"]')
 assert page.evaluate('document.documentElement.scrollWidth')<=390
 page.locator('#q').fill('cuff')
 assert page.locator('nav a').count()>0
 page.locator('#seek').press('End')
 assert '360' in page.locator('#frame').inner_text()
 page.goto(sys.argv[1].rstrip('/')+'/tubes/')
 page.locator('#twelve').click()
 page.wait_for_selector('#twelve[aria-pressed=true]')
 assert '36,480' in page.locator('#count').inner_text()
 c=page.locator('canvas')
 before=c.screenshot()
 c.press('ArrowRight')
 assert before!=c.screenshot()
 page.locator('#eight').click()
 page.locator('#reset').click()
 assert '24,320' in page.locator('#count').inner_text()
 page.goto(sys.argv[1].rstrip('/')+'/mechanism/')
 page.wait_for_selector('dd')
 assert '160 triangles' in page.locator('#note').text_content()
 page.locator('#both').click()
 assert page.locator('dd').count()==6
 page.locator('[data-frame="285"]').click()
 assert page.locator('output').inner_text().endswith('285.0')
 page.locator('#play').click()
 page.wait_for_function("document.querySelector('input').value!=='285'")
 page.locator('#play').click()
 page.locator('#right').click()
 page.locator('#thick').click()
 page.locator('[data-frame="169"]').click()
 page.screenshot(path='mobile-mount.png')
 assert page.evaluate('document.documentElement.scrollWidth')<=390
 page.set_viewport_size({'width':1280,'height':920})
 c=page.locator('canvas')
 before=c.screenshot()
 c.press('ArrowLeft')
 assert c.screenshot()!=before
 page.locator('#fit').click()
 page.screenshot(path='desktop-mount.png')
 print(issues)
 assert not issues
 b.close()

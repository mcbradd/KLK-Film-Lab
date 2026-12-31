"""Playwright against a local server or the public Pages URL. Screens stay local."""
import argparse
import json
from pathlib import Path
from statistics import median
from io import BytesIO
from PIL import Image, ImageChops, ImageStat
def matches(a,b):
    # Allow minor GPU rounding differences on replay.
    delta=ImageChops.difference(Image.open(BytesIO(a)),Image.open(BytesIO(b)))
    return max(ImageStat.Stat(delta).mean)<.015 and max(hi for lo,hi in delta.getextrema())<20

from playwright.sync_api import sync_playwright

args=argparse.ArgumentParser()
args.add_argument('url')
args.add_argument('--out',default='proof/play')
opt=args.parse_args()
folder=Path(opt.out)
folder.mkdir(parents=True,exist_ok=True)
base=opt.url.rstrip('/')+'/'
def ready(page,name):
    page.wait_for_selector(f'#work.ready[data-scene="{name}"]',timeout=16000)
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
def fit(page):
    return page.evaluate('document.documentElement.scrollWidth <= innerWidth')
def track(page):
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
def watch(page,selector):
    return page.locator(selector).bounding_box()
def change(page,sel,fraction):
    slider=page.locator(sel)
    slider.evaluate('(el,p)=>{el.value=p*el.max;el.dispatchEvent(new Event("input"))}',fraction)
def delay(page):
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')

with sync_playwright() as pw:
    errors=[]
    b=pw.chromium.launch(channel='chrome')
    p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    track(p)
    p.goto(base)
    ready(p,'light')
    perf=p.evaluate("""() => {
      const gl=document.querySelector('canvas').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable',
              readyCheckMs:Math.round(performance.now()),
              transferAtCheck:performance.getEntriesByType('resource').reduce((s,r)=>s+r.transferSize,0)}
    }""")
    print('Browser',b.version,perf,flush=True)
    p.screenshot(path=folder/'desktop.png')
    names=p.locator('#rail a').evaluate_all("els=>els.map(a=>a.hash.slice(6))")
    assert len(names)==len(set(names))==9
    canvas=p.locator('#model')
    for name in names:
        p.locator(f'#rail a[href="#play/{name}"]').click()
        ready(p,name)
        assert fit(p)
        assert p.locator('#rail a[aria-current]').get_attribute('href')=='#play/'+name
        before=p.locator('#time').input_value()
        p.locator('#off').click()
        delay(p)
        off=canvas.screenshot(path=folder/f'{name}-off.png')
        p.locator('#on').click()
        delay(p)
        on=canvas.screenshot(path=folder/f'{name}-on.png')
        assert off!=on and p.locator('#time').input_value()==before,name
        canvas.press('ArrowRight')
        delay(p)
        assert on!=canvas.screenshot(),name
        canvas.press('Home')
        canvas.evaluate('el=>el.blur()')
        delay(p)
        assert matches(on,canvas.screenshot(path=folder/f'{name}-restored.png')),name
        for frac in [0,.37,1,.37]:
            change(p,'#time',frac)
            delay(p)
            assert p.locator('#work.ready').count(),name
            if frac==.37:
                if before is None:assert matches(middle,canvas.screenshot()),name
                else:middle=canvas.screenshot();before=None
        p.locator('#play').click()
        p.wait_for_function("document.querySelector('#time').value!=='370' && document.querySelector('#time').value!=='133'")
        p.locator('#off').click()
        assert p.locator('#play').get_attribute('aria-label')=='Play motion'
        p.locator('#reset').click()
        if name=='light':
            p.locator('#off').click()
            p.locator('#value').press('ArrowRight')
            assert p.locator('#on').get_attribute('aria-pressed')=='true'
        if name=='grip':
            # Same slider value, both sides of the moving reach boundary.
            change(p,'#value',.9)
            for t,separated in [(.1,True),(.5,True),(.7,False),(.5,True),(.1,True)]:
                change(p,'#time',t)
                delay(p)
                feedback=p.locator('#why').inner_text()
                assert ('Out of reach' in feedback)==separated,(t,feedback)
                assert ('pink lines' in feedback)==separated,(t,feedback)
                if t==.1:p.screenshot(path=folder/'reach.png')
            change(p,'#value',.6)
            change(p,'#time',.4)
            p.locator('#play').click()
            for phrase in ['The pads meet','Out of reach']:
                p.wait_for_function("text=>document.querySelector('#why').textContent.includes(text)",arg=phrase,timeout=7600)
            p.locator('#reset').click()
        print(name,'ok',flush=True)
    p.locator('#expand').click()
    p.locator('#larger').click()
    p.keyboard.press('Escape')
    assert p.locator('#tools').is_visible()
    p.locator('#rail a[href="#play/light"]').click()
    ready(p,'light')
    p.locator('#reset').click()
    p.locator('#value').press('End')
    delay(p)
    p.screenshot(path=folder/'bright.png')
    p.locator('#deep').click()
    p.locator('#evidence').click()
    p.wait_for_selector('nav a[href="#edge"][aria-current]')
    p.go_back()
    ready(p,'light')
    assert p.locator('#value').input_value()=='100'
    p.goto(base+'#contact')
    p.wait_for_selector('nav a[href="#contact"][aria-current]')
    p.locator('.example').click()
    ready(p,'grip')
    p.goto(base)
    ready(p,'light')
    p.locator('#play').click()
    samples=p.evaluate("""()=>new Promise(resolve=>{
      const pts=[]
      function sample(t){pts.push(t);if(pts.length<142)requestAnimationFrame(sample);else resolve(pts.slice(22).map((x,i)=>x-pts[i+21]))}
      requestAnimationFrame(sample)
    })""")
    perf.update({'frames':len(samples),'medianMs':round(median(samples),2),'p95Ms':round(sorted(samples)[113],2),'maxMs':round(max(samples),2)})
    print(perf,flush=True)
    (folder/'metrics.json').write_text(json.dumps(perf,indent=2))
    p.close()
    m=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
    track(m)
    m.goto(base)
    ready(m,'light')
    m.screenshot(path=folder/'phone.png')
    c=m.locator('#model')
    m.evaluate('document.fonts.ready')
    m.wait_for_timeout(350)
    old=c.screenshot(path=folder/'old.png')
    box=c.bounding_box()
    start=box['y']+box['height']/2
    cdp=m.context.new_cdp_session(m)
    def swipe(x,y,dx,dy):
        for i in range(11):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart','touchPoints':[{'x':x+i*dx,'y':y+i*dy}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        m.wait_for_timeout(240)
    swipe(100,start,15,0)
    assert c.screenshot()!=old and m.evaluate('scrollY')==0
    m.locator('#home').tap()
    delay(m)
    m.wait_for_timeout(350)
    assert matches(c.screenshot(path=folder/'new.png'),old)
    swipe(150,start,0,-11)
    assert m.evaluate('scrollY')>0
    for w,h in [(320,568),(568,320),(390,844),(844,390),(768,1024),(1170,800)]:
        m.set_viewport_size({'width':w,'height':h})
        for name in names:
            m.locator(f'#rail a[href="#play/{name}"]').tap()
            ready(m,name)
            assert fit(m),(w,h,name)
            box=watch(m,'#on')
            assert box['y']+box['height']<=h,(w,h,name,box)
            assert watch(m,'#model')['height']>120,(w,h,name)
            m.locator('#off').tap()
            second=watch(m,'#on')
            assert abs(box['y']-second['y'])<4,(w,h,name,box,second)
            if name=='light' and h<=568:
                feedback=watch(m,'#why')
                assert feedback['y']+feedback['height']<=h,(w,h,feedback)
            if w==390:m.screenshot(path=folder/(name+'-phone.png'))
        print('touch viewport',w,h,'ok',flush=True)
    m.close()
    assert not errors,errors
    f=b.new_page(viewport={'width':320,'height':568})
    f.add_init_script("const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t.includes('webgl')?null:orig.call(this,t,...a)}")
    f.goto(base)
    f.wait_for_selector('#work.failed')
    for name in names:
        f.locator(f'#rail a[href="#play/{name}"]').click()
        for button in ['off','on']:
            f.locator('#'+button).click()
            f.wait_for_function("s=>{const p=document.querySelector('#poster');return p.src.endsWith(s)&&p.complete&&p.naturalWidth>0}",arg=name+'-'+button+'.webp')
        assert fit(f)
    print('Fallback previews passed')
    b.close()

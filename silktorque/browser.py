"""Replay with Python, Playwright, Pillow and Chrome. Supply a site root URL."""
import io
import sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

url = sys.argv[1].rstrip('/') + '/silktorque/'

def shot(page, i):
    page.eval_on_selector('#stage', "e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    return Image.open(io.BytesIO(page.locator('.viewport').nth(i).screenshot())).convert('RGB')

def different(a,b):
    return ImageChops.difference(a,b).getbbox() is not None

def exercise(p):
    problems=[]
    p.on('pageerror',lambda ex:problems.append(str(ex)))
    p.on('console',lambda m:problems.append(m.text) if m.type=='error' else None)
    p.on('response',lambda r:problems.append(r.url) if r.status>=400 else None)
    p.goto(url)
    p.wait_for_selector('#stage[data-frame="21"]')
    p.evaluate('document.fonts.ready')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    stage=p.locator('#stage')
    # A callback timestamp just before the Play tap must not undo a seek.
    assert p.evaluate("""()=>{
        const real=window.requestAnimationFrame, play=document.querySelector('#play')
        let callback
        try{
            window.requestAnimationFrame=fn=>{callback=fn;return 0}
            const stale=performance.now()-8
            play.click()
            callback(stale)
            play.click()
            return document.querySelector('#stage').dataset.frame
        } finally { window.requestAnimationFrame=real }
    }""")=='21'
    old,new=shot(p,0),shot(p,1)
    p.locator('#next').tap()
    assert stage.get_attribute('data-frame')=='22'
    p.locator('#prev').tap()
    assert stage.get_attribute('data-frame')=='21'
    slider=p.locator('#gust')
    slider.press('Home')
    assert stage.get_attribute('data-gust')=='0'
    assert not different(old,shot(p,0)) and different(new,shot(p,1))
    slider.press('End')
    assert not different(new,shot(p,1))
    p.eval_on_selector('#frame', "(e)=>{e.value=10;e.dispatchEvent(new Event('input'))}")
    assert different(old,shot(p,0)) and different(new,shot(p,1))
    p.locator('#restart').tap()
    p.wait_for_function('Number(document.querySelector("#stage").dataset.frame)<10')
    assert p.locator('#play').inner_text()=='Hold'
    p.locator('#frame').press('Home')
    assert stage.get_attribute('data-frame')=='0' and p.locator('#play').inner_text()=='Play'
    p.locator('#play').tap()
    p.wait_for_function('Number(document.querySelector("#stage").dataset.frame)>=8')
    p.locator('#play').tap()
    stopped=stage.get_attribute('data-frame')
    assert 8<=int(stopped)<120 and p.locator('#play').inner_text()=='Play'
    stage.press('ArrowLeft')
    assert stage.get_attribute('data-yaw')=='-10'
    stage.press('Home')
    stage.scroll_into_view_if_needed()
    box=stage.bounding_box()
    cx=box['x']+box['width']*.29
    cy=box['y']+box['height']*.5
    dev=p.context.new_cdp_session(p)
    for j in range(8):
        dev.send('Input.dispatchTouchEvent',dict(type='touchMove' if j else 'touchStart',
            touchPoints=[dict(x=cx+j*box['width']*.05,y=cy)]))
    dev.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    angle=stage.get_attribute('data-yaw')
    assert abs(float(angle))>60 and stage.get_attribute('data-frame')==stopped
    p.locator('#play').tap()
    p.wait_for_function('document.querySelector("#stage").dataset.frame==="120"',timeout=6000)
    assert stage.get_attribute('data-yaw')==angle
    p.locator('#gustEnd').tap()
    assert different(old,shot(p,0)) and different(new,shot(p,1))
    p.locator('#reset').tap()
    assert not different(old,shot(p,0)) and not different(new,shot(p,1))
    assert not problems,problems

with sync_playwright() as pw:
    br=pw.chromium.launch(channel='chrome',args=['--enable-gpu'])
    print('Chrome',br.version)
    for w,h in ((320,720),(390,844),(844,390),(768,1024),(1280,870)):
        p=br.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce')
        exercise(p)
        print(w,h,'gust, step, seek, touch orbit, resume and restored pixels passed',flush=True)
        p.close()
    p=br.new_page(viewport=dict(width=390,height=844))
    p.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
    p.goto(url)
    p.wait_for_selector('#failure img')
    p.wait_for_function('document.querySelector("#failure img").naturalWidth>0')
    assert not any(p.locator(el).is_visible() for el in ['#tools','#stage'])
    print('Held render fallback passed',flush=True)
    br.close()

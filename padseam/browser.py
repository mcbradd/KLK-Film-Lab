"""Run with a Film Lab root URL, Python, Playwright, Chrome and Pillow."""
import io
import json
import sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

root = sys.argv[1].rstrip('/') + '/'

def picture(locator):
    locator.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
    locator.page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    return Image.open(io.BytesIO(locator.screenshot())).convert('RGB')

def same(a,b):
    # Adjacent 8-bit values can alternate on antialiased edges across redraws.
    return a.size==b.size and all(peak<=1 for _,peak in ImageChops.difference(a,b).getextrema())

def seek(page,frame):
    page.eval_on_selector('#frame',"""(input,f)=>{
        input.value=f
        input.dispatchEvent(new Event('input'))
    }""",frame)

def swipe(page,locator,start,end):
    locator.scroll_into_view_if_needed()
    rect=locator.bounding_box()
    client=page.context.new_cdp_session(page)
    for step in range(9):
        x=rect['x']+rect['width']*(start+(end-start)*step/8)
        client.send('Input.dispatchTouchEvent',dict(type='touchStart' if step==0 else 'touchMove',
            touchPoints=[dict(x=x,y=rect['y']+rect['height']/2)]))
    client.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    client.detach()

def exercise(page):
    problems=[]
    page.on('pageerror',lambda e:problems.append(str(e)))
    page.on('console',lambda m:problems.append(m.text) if m.type=='error' else None)
    page.on('response',lambda r:problems.append(r.url) if r.status>=400 else None)
    page.goto(root+'padseam/')
    stage=page.locator('#stage')
    page.wait_for_selector('#stage[data-frame="24"]')
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    def state():
        return page.eval_on_selector_all('figure output','els=>els.map(el=>+el.dataset.gap)')
    assert state()==[12,0]
    held=picture(stage)
    page.locator('#front').tap()
    page.locator('#zoom').tap()
    assert stage.get_attribute('data-focus')=='true'
    # A point inside the open passage shows the background on one side
    # and orange fabric on the other. Verify this from both ends.
    for angle in ['front','back']:
        page.locator('#'+angle).tap()
        assert stage.get_attribute('data-yaw')==('180' if angle=='back' else '0')
        image=picture(stage)
        box=stage.bounding_box()
        for i,pane in enumerate(page.locator('.viewport').all()):
            rect=pane.bounding_box()
            x=round(rect['x']-box['x']+rect['width']/2)
            y=round(rect['y']-box['y']+rect['height']/2)
            r,g,b=image.getpixel((x,y))
            assert (r>b+70 if i else b>r+15 and r<80),(angle,i,r,g,b)
    page.locator('#oblique').tap()
    assert stage.get_attribute('data-yaw')=='-37'
    assert state()==[12,0] and not same(image,picture(stage))
    page.locator('#reset').tap()
    assert same(held,picture(stage))
    page.locator('#open').tap()
    start=picture(stage)
    assert state()[0]==state()[1]>12 and not same(held,start)
    seek(page,48)
    assert same(start,picture(stage))
    seek(page,19.75)
    before=picture(stage)
    assert state()[1]>0
    for f in [20,22.5,28]:
        seek(page,f)
        assert state()==[12,0]
    seek(page,28.25)
    assert state()[1]>0 and same(before,picture(stage))
    swipe(page,page.locator('#frame'),.25,.77)
    assert float(stage.get_attribute('data-frame'))>31
    seek(page,8.25)
    quarter=picture(stage)
    stage.press('ArrowUp')
    assert stage.get_attribute('data-pitch')=='12'
    stage.press('Home')
    assert same(quarter,picture(stage))
    swipe(page,stage,.2,.62)
    yaw=stage.get_attribute('data-yaw')
    assert float(yaw)>90 and stage.get_attribute('data-frame')=='8.25'
    assert not same(quarter,picture(stage))
    page.locator('#play').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)>11')
    page.locator('#play').tap()
    stopped=float(stage.get_attribute('data-frame'))
    assert stopped>11
    page.wait_for_timeout(120)
    assert float(stage.get_attribute('data-frame'))==stopped
    page.locator('#reverse').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)<'+str(stopped-1))
    stage.press('Space')
    assert stage.get_attribute('data-yaw')==yaw
    assert page.locator('#reverse').inner_text()=='Reverse'
    page.locator('#peak').tap()
    page.locator('#reset').tap()
    assert same(held,picture(stage))
    assert not problems,problems

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-gpu'])
    print('Chrome',browser.version)
    for w,h in ((320,720),(390,844),(844,390),(768,1024),(1280,870)):
        page=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce')
        exercise(page)
        print(w,h,'peak closure, both sightlines, release, touch seek and orbit, playback and pixel return within one level passed',flush=True)
        page.close()
    page=browser.new_page(viewport=dict(width=320,height=720))
    page.goto(root)
    page.locator('a[href="./padseam/"]').click()
    page.wait_for_selector('#stage[data-frame="24"]')
    assert page.locator('#hint').is_visible()
    page.locator('header a[href="../appendix.html#padseam"]').click()
    page.wait_for_selector('#demo[href="./padseam/"]')
    page.wait_for_selector('#plot[data-study="padseam"]>div')
    assert page.locator('#plot').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.get_by_role('button',name='Run test',exact=True).click()
    page.wait_for_function('document.querySelector("pre").textContent.includes("peakGapMM")')
    assert json.loads(page.locator('pre').inner_text())==page.request.get(root+'padseam/result.json').json()
    page.locator('#demo').click()
    page.wait_for_selector('#stage[data-frame="24"]')
    print('Playground, appendix, chart and worker results passed')
    page.close()
    for js in (True,False):
        page=browser.new_page(viewport=dict(width=320,height=720),java_script_enabled=js)
        if js:
            page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
        page.goto(root+'padseam/')
        assert page.locator('#failure img').evaluate('img=>img.naturalWidth>0')
        assert 'Shaping the underside' in page.locator('#failure').inner_text()
        assert not any(page.locator(el).is_visible() for el in ['#tools','#controls','#stage','#hint','#detail'])
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.close()
    print('Held render fallback passed at 320 px without WebGL and without JavaScript')
    browser.close()

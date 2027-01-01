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
    page.goto(root+'satinloop/')
    stage=page.locator('#stage')
    page.wait_for_selector('#stage[data-frame="48"]')
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    def state():
        return page.eval_on_selector_all('figure output','els=>els.map(el=>+el.dataset.width)')
    peak=[2.920151,99.961369]
    assert state()==peak,state()
    held=picture(stage)
    page.locator('#zoom').tap()
    assert stage.get_attribute('data-focus')=='true'
    page.locator('#front').tap()
    image=picture(stage)
    assert not same(image,held) and state()==peak
    box=stage.bounding_box()
    # From the front at the pinch, teal reverse and red face meet only on the left.
    for i,pane in enumerate(page.locator('.viewport').all()):
        rect=pane.bounding_box()
        x=round(rect['x']-box['x'])
        y=round(rect['y']-box['y'])
        im=image.crop((x,y,x+round(rect['width']),y+round(rect['height'])))
        colors=im.getcolors(maxcolors=im.width*im.height)
        teal=sum(n for n,(r,g,b) in colors if g>80 and g>r+36 and b>r+35)
        red=sum(n for n,(r,g,b) in colors if r>125 and r>g+48 and r>b+36)
        assert red>100 and (teal<12 if i else teal>100),(i,teal,red)
    for angle in ['back','side']:
        page.locator('#'+angle).tap()
        assert state()==peak and not same(image,picture(stage))
    page.locator('#reset').tap()
    assert same(held,picture(stage))
    for roll,spans in [(0,[2.229558,99.973607]),(180,[3.105911,99.953453]),(90,peak)]:
        page.select_option('#roll',str(roll))
        assert state()==spans,state()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        seek(page,47.5)
        assert state()[0]>20 and state()[1]>99
        seek(page,48)
    page.locator('#start').tap()
    begin=picture(stage)
    seek(page,96)
    assert same(begin,picture(stage))
    page.locator('#half').tap()
    assert same(held,picture(stage))
    if page.viewport_size['width']==1280:
        for _ in range(36):
            stage.press('ArrowRight')
            assert state()==peak
        assert stage.get_attribute('data-yaw')=='398' and same(held,picture(stage))
        stage.press('Home')
    swipe(page,page.locator('#frame'),.25,.77)
    assert float(stage.get_attribute('data-frame'))>31
    seek(page,8.5)
    half_step=picture(stage)
    stage.press('ArrowUp')
    assert stage.get_attribute('data-pitch')=='-2'
    stage.press('Home')
    assert same(half_step,picture(stage))
    swipe(page,stage,.2,.62)
    yaw=stage.get_attribute('data-yaw')
    assert float(yaw)>90 and stage.get_attribute('data-frame')=='8.5'
    assert not same(half_step,picture(stage))
    page.locator('#play').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)>11')
    stage.press('ArrowLeft')
    assert float(stage.get_attribute('data-yaw'))==float(yaw)-10
    yaw=stage.get_attribute('data-yaw')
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
    page.locator('#half').tap()
    page.locator('#reset').tap()
    assert same(held,picture(stage))
    assert not problems,problems

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-gpu'])
    print('Chrome',browser.version)
    for w,h in ((320,720),(390,844),(844,390),(768,1024),(1280,870)):
        page=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce')
        exercise(page)
        print(w,h,'added roll, both satin faces, loop, touch seek and orbit, playback and pixel return within one level passed',flush=True)
        page.close()
    page=browser.new_page(viewport=dict(width=320,height=720))
    page.goto(root)
    page.locator('a[href="./satinloop/"]').click()
    page.wait_for_selector('#stage[data-frame="48"]')
    assert page.locator('#hint').is_visible()
    page.locator('header a[href="../appendix.html#satinloop"]').click()
    page.wait_for_selector('#demo[href="./satinloop/"]')
    page.wait_for_selector('#plot[data-study="satinloop"]>div')
    assert page.locator('#plot').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.get_by_role('button',name='Run test',exact=True).click()
    page.wait_for_function('document.querySelector("pre").textContent.includes("minWidthPercent")')
    assert json.loads(page.locator('pre').inner_text())==page.request.get(root+'satinloop/result.json').json()
    page.locator('#demo').click()
    page.wait_for_selector('#stage[data-frame="48"]')
    print('Playground, appendix, chart and worker results passed')
    page.close()
    for js in (True,False):
        page=browser.new_page(viewport=dict(width=320,height=720),java_script_enabled=js)
        if js:
            page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
        page.goto(root+'satinloop/')
        assert page.locator('#failure img').evaluate('img=>img.naturalWidth>0')
        assert 'Carrying the grip' in page.locator('#failure').inner_text()
        assert not any(page.locator(el).is_visible() for el in ['#tools','#controls','#stage','#hint','#detail'])
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.close()
    print('Held render fallback passed at 320 px without WebGL and without JavaScript')
    browser.close()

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
    page.goto(root+'seamgrid/')
    stage=page.locator('#stage')
    page.wait_for_selector('#stage[data-frame="0"]')
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    def state():
        return page.eval_on_selector_all('figure output','els=>els.map(el=>+el.dataset.gap)')
    assert state()==[2.74738121,0]
    held=picture(stage)
    for angle in ['front','back']:
        page.locator('#'+angle).tap()
        image=picture(stage)
        box=stage.bounding_box()
        for i,pane in enumerate(page.locator('.viewport').all()):
            rect=pane.bounding_box()
            x=round(rect['x']-box['x'])
            y=round(rect['y']-box['y'])
            im=image.crop((x,y,x+round(rect['width']),y+round(rect['height'])))
            colors=im.getcolors(maxcolors=im.width*im.height)
            def near(target):
                return sum(n for n,c in colors if all(abs(a-b)<=5 for a,b in zip(c,target)))
            if i:
                assert near((112,255,203))>20
            else:
                assert near((255,212,82))>10 and near((255,102,200))>5
    page.locator('#mark').tap()
    assert not same(picture(stage),image)
    page.locator('#mark').tap()
    page.locator('#oblique').tap()
    page.locator('#zoom').tap()
    assert stage.get_attribute('data-yaw')=='32' and stage.get_attribute('data-focus')=='false'
    assert not same(held,picture(stage))
    page.locator('#reset').tap()
    assert same(held,picture(stage))
    for bits,peak,gap in [(8,7,.15912724),(12,11,.00999641),(16,10,.00063372),(4,0,2.74738121)]:
        page.select_option('#bits',str(bits))
        seek(page,peak)
        assert state()==[gap,0],state()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        seek(page,21.25)
        assert state()[0]>0 and state()[1]==0
    seek(page,48)
    assert same(held,picture(stage))
    page.locator('#half').tap()
    assert not same(held,picture(stage))
    swipe(page,page.locator('#frame'),.25,.77)
    assert float(stage.get_attribute('data-frame'))>31
    seek(page,8.25)
    quarter=picture(stage)
    stage.press('ArrowUp')
    assert stage.get_attribute('data-pitch')=='10'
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
    page.locator('#start').tap()
    page.locator('#reset').tap()
    assert same(held,picture(stage))
    assert not problems,problems

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-gpu'])
    print('Chrome',browser.version)
    for w,h in ((320,720),(390,844),(844,390),(768,1024),(1280,870)):
        page=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce')
        exercise(page)
        print(w,h,'precision, both stripes, loop, touch seek and orbit, playback and pixel return within one level passed',flush=True)
        page.close()
    page=browser.new_page(viewport=dict(width=320,height=720))
    page.goto(root)
    page.locator('a[href="./seamgrid/"]').click()
    page.wait_for_selector('#stage[data-frame="0"]')
    assert page.locator('#hint').is_visible()
    page.locator('header a[href="../appendix.html#seamgrid"]').click()
    page.wait_for_selector('#demo[href="./seamgrid/"]')
    page.wait_for_selector('#plot[data-study="seamgrid"]>div')
    assert page.locator('#plot').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.get_by_role('button',name='Run test',exact=True).click()
    page.wait_for_function('document.querySelector("pre").textContent.includes("rmsErrorMM")')
    assert json.loads(page.locator('pre').inner_text())==page.request.get(root+'seamgrid/result.json').json()
    page.locator('#demo').click()
    page.wait_for_selector('#stage[data-frame="0"]')
    print('Playground, appendix, chart and worker results passed')
    page.close()
    for js in (True,False):
        page=browser.new_page(viewport=dict(width=320,height=720),java_script_enabled=js)
        if js:
            page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
        page.goto(root+'seamgrid/')
        assert page.locator('#failure img').evaluate('img=>img.naturalWidth>0')
        assert 'two edges round' in page.locator('#failure').inner_text()
        assert not any(page.locator(el).is_visible() for el in ['#tools','#controls','#stage','#hint','#detail'])
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.close()
    print('Held render fallback passed at 320 px without WebGL and without JavaScript')
    browser.close()

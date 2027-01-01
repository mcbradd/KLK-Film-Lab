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
    return a.size==b.size and ImageChops.difference(a,b).getbbox() is None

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
    page.goto(root+'griparc/')
    stage=page.locator('#stage')
    page.wait_for_selector('#stage[data-frame="48"]')
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    panes=page.locator('.viewport').all()
    def state():
        return page.eval_on_selector_all('figure output','els=>els.map(el=>[+el.dataset.diameter,+el.dataset.miss])')
    assert state()==[[40,75],[80,0]]
    a,b=map(picture,panes)
    assert not same(a,b)
    page.select_option('#method','center')
    assert state()==[[80,75],[80,0]]
    assert not same(a,picture(panes[0])) and same(b,picture(panes[1]))
    page.select_option('#method','points')
    assert same(a,picture(panes[0]))
    for frame in (0,96):
        seek(page,frame)
        assert state()==[[80,0],[80,0]]
        for pane in panes:
            image=picture(pane)
            # All warm-colored parts must fit, including the outermost jaw.
            colors=image.load()
            warm=[(x,y) for x in range(image.width) for y in range(image.height)
                  if colors[x,y][0]>95 and colors[x,y][0]>colors[x,y][2]*1.35]
            assert warm
            for axis,size in enumerate(image.size):
                coords=[p[axis] for p in warm]
                assert min(coords)>1 and max(coords)<size-2
    page.locator('#peak').tap()
    assert same(a,picture(panes[0]))
    swipe(page,page.locator('#frame'),.5,.72)
    assert float(stage.get_attribute('data-frame'))>60
    seek(page,30.25)
    held=picture(stage)
    seek(page,83)
    assert not same(held,picture(stage))
    seek(page,30.25)
    assert same(held,picture(stage))
    page.locator('#back').tap()
    assert stage.get_attribute('data-yaw')=='180' and not same(held,picture(stage))
    page.locator('#front').tap()
    stage.press('ArrowUp')
    assert stage.get_attribute('data-pitch')=='10'
    stage.press('Home')
    assert same(held,picture(stage))
    swipe(page,stage,.2,.62)
    yaw=stage.get_attribute('data-yaw')
    assert float(yaw)>95 and stage.get_attribute('data-frame')=='30.25'
    assert not same(held,picture(stage))
    page.locator('#play').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)>34')
    page.locator('#play').tap()
    stopped=float(stage.get_attribute('data-frame'))
    assert stopped>34 and stopped%1==.25
    page.locator('#reverse').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)<'+str(stopped-2))
    page.locator('#reverse').tap()
    assert stage.get_attribute('data-yaw')==yaw
    # Switch direction while running, then use Space to pause a reverse pass.
    seek(page,48.25)
    page.locator('#play').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)>51')
    for button,sign in [('reverse','<'),('play','>'),('reverse','<')]:
        page.locator('#'+button).tap()
        assert page.locator('#'+button).inner_text()=='Pause'
        anchor=stage.get_attribute('data-frame')
        page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)'+sign+anchor,timeout=2500)
    stage.press('Space')
    assert page.locator('#play').inner_text()=='Play' and page.locator('#reverse').inner_text()=='Reverse'
    assert float(stage.get_attribute('data-frame'))%1==.25 and stage.get_attribute('data-yaw')==yaw
    page.locator('#reset').tap()
    seek(page,30.25)
    assert same(held,picture(stage))
    assert not problems,problems

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-gpu'])
    print('Chrome',browser.version)
    for w,h in ((320,720),(390,844),(844,390),(768,1024),(1280,870)):
        page=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce')
        exercise(page)
        print(w,h,'framing, method switch, touch seek and orbit, playback and pixel return passed',flush=True)
        page.close()
    page=browser.new_page()
    page.goto(root+'appendix.html#griparc')
    page.wait_for_selector('#demo[href="./griparc/"]')
    page.get_by_role('button',name='Run test',exact=True).click()
    page.wait_for_function('document.querySelector("pre").textContent.includes("minimumDiameter")')
    output=json.loads(page.locator('pre').inner_text())
    assert output==page.request.get(root+'griparc/result.json').json()
    print('Appendix link and worker results passed')
    page=browser.new_page(viewport=dict(width=390,height=844))
    page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
    page.goto(root+'griparc/')
    page.wait_for_function('document.querySelector("#failure img").naturalWidth>0')
    assert not any(page.locator(el).is_visible() for el in ['#tools','#controls','#stage'])
    print('Held render fallback passed')
    browser.close()

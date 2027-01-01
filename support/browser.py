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
    page.goto(root+'support/')
    stage=page.locator('#stage')
    page.wait_for_selector('#stage[data-frame="12"]')
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    def state():
        return page.eval_on_selector_all('figure output','els=>els.map(el=>[+el.dataset.lift,+el.dataset.drop])')
    assert state()==[[82.560096,0],[0,114.14599]],state()
    held=picture(stage)
    page.locator('#feet').tap()
    close=picture(stage)
    assert stage.get_attribute('data-focus')=='-1' and not same(held,close)
    # The same boot returns to the deck when the opposite side lifts.
    assert state()[0][0]==82.560096
    seek(page,36)
    assert state()[0][0]==0 and page.locator('#first').inner_text()=='Boot planted'
    assert float(page.locator('#first').get_attribute('data-rig-lift'))==82.560096
    seek(page,12)
    # Orange gap witness on the left, mint floor outline on the right.
    for idx,pane in enumerate(page.locator('.viewport').all()):
        im=picture(pane)
        lower=im.crop((0,round(im.height*.55),im.width,im.height))
        pixels=list(lower.get_flattened_data() if hasattr(lower,'get_flattened_data') else lower.getdata())
        assert any((r>232 and 120<g<190 and b<98) if idx==0 else
                   (r<155 and g>227 and b>195) for r,g,b in pixels)
    page.locator('#reset').tap()
    assert same(held,picture(stage))
    for width,lift,drop in [(420,26.180123,30.86582),(1000,138.93146,233.750459),(720,82.560096,114.14599)]:
        page.select_option('#width',str(width))
        assert state()==[[lift,0],[0,drop]],state()
        seek(page,36)
        assert state()==[[lift,0],[0,drop]],state()
        page.locator('#feet').tap()
        assert stage.get_attribute('data-focus')=='1'
        page.locator('#reset').tap()
        seek(page,12)
    assert same(held,picture(stage))
    swipe(page,page.locator('#frame'),.25,.77)
    assert float(stage.get_attribute('data-frame'))>31
    seek(page,8.25)
    quarter=picture(stage)
    seek(page,24)
    assert not same(quarter,picture(stage))
    seek(page,8.25)
    assert same(quarter,picture(stage))
    page.locator('#side').tap()
    assert stage.get_attribute('data-yaw')=='-69' and not same(quarter,picture(stage))
    page.locator('#front').tap()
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
        print(w,h,'plant markers, stances, touch seek and orbit, playback and pixel return within one level passed',flush=True)
        page.close()
    page=browser.new_page(viewport=dict(width=320,height=720))
    page.goto(root)
    page.locator('a[href="./support/"]').click()
    page.wait_for_selector('#stage[data-frame="12"]')
    assert page.locator('#hint').is_visible()
    page.locator('header a[href="../appendix.html#support"]').click()
    page.wait_for_selector('#demo[href="./support/"]')
    page.wait_for_selector('#plot[data-study="support"]>div')
    assert page.locator('#plot').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.get_by_role('button',name='Run test',exact=True).click()
    page.wait_for_function('document.querySelector("pre").textContent.includes("lift_mm")')
    assert json.loads(page.locator('pre').inner_text())==page.request.get(root+'support/result.json').json()
    page.locator('#demo').click()
    page.wait_for_selector('#stage[data-frame="12"]')
    print('Playground, appendix, chart and worker results passed')
    page.close()
    for js in (True,False):
        page=browser.new_page(viewport=dict(width=320,height=720),java_script_enabled=js)
        if js:
            page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
        page.goto(root+'support/')
        assert page.locator('#failure img').evaluate('img=>img.naturalWidth>0')
        assert 'On the left, one boot lifts.' in page.locator('#failure').inner_text()
        assert not any(page.locator(el).is_visible() for el in ['#tools','#controls','#stage','#hint','#detail'])
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.close()
    print('Held render fallback passed at 320 px without WebGL and without JavaScript')
    browser.close()

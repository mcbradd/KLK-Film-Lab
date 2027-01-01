"""Supply the site root URL. Requires Python, Playwright, Pillow and Chrome."""
import io
import sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

root = sys.argv[1].rstrip('/') + '/'

def picture(page):
    data = page.locator('#stage').screenshot()
    return Image.open(io.BytesIO(data)).convert('RGB')

def same(a,b):
    return ImageChops.difference(a,b).getbbox() is None

def seek(page,frame):
    page.eval_on_selector('#frame',"""(input,f)=>{
        input.value = f
        input.dispatchEvent(new Event('input'))
    }""",frame)

def exercise(page):
    problems = []
    page.on('pageerror',lambda e:problems.append(str(e)))
    page.on('console',lambda m:problems.append(m.text) if m.type=='error' else None)
    page.on('response',lambda r:problems.append(r.url) if r.status>=400 else None)
    page.goto(root+'pressure/')
    stage = page.locator('#stage')
    page.wait_for_selector('#stage[data-frame="64"]')
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.locator('#first').inner_text()=='Far side 4.00 mm'
    assert page.locator('#second').inner_text()=='Far side 0.00 mm'
    def check_framing():
        for pane in page.locator('.viewport').all():
            image=Image.open(io.BytesIO(pane.screenshot())).convert('RGB')
            pixels=image.load()
            amber=[(x,y) for x in range(image.width) for y in range(image.height)
                   if pixels[x,y][0]>80 and pixels[x,y][0]>pixels[x,y][2]*1.4]
            assert amber
            for axis,limit in enumerate(image.size):
                coords=[p[axis] for p in amber]
                assert min(coords)>1 and max(coords)<limit-2,(frame, image.size, min(coords), max(coords))
    page.locator('#reset').tap()
    for frame in (64,128):
        seek(page,frame)
        for _ in range(5):
            stage.press('ArrowLeft')
        assert stage.get_attribute('data-yaw')=='-88'
        check_framing()
        page.locator('#reset').tap()
        for key,pitch in [('ArrowUp','85'),('ArrowDown','-85')]:
            for _ in range(12):
                stage.press(key)
            assert stage.get_attribute('data-pitch')==pitch
            check_framing()
            page.locator('#reset').tap()
    page.locator('#peak').tap()
    page.locator('#back').tap()
    back = picture(page)
    seek(page,31.25)
    assert not same(back,picture(page))
    page.locator('#peak').tap()
    assert same(back,picture(page))
    page.locator('#method').select_option('unwrapped')
    assert page.locator('#front').get_attribute('aria-pressed')=='true'
    assert page.locator('#first').inner_text()=='Seam gap 4.00 mm'
    assert page.locator('#second').inner_text()=='Seam gap 0.00 mm'
    seam = picture(page)
    assert not same(back,seam)
    page.locator('#method').select_option('local')
    assert page.locator('#first').inner_text()=='55.96% max edge change'
    assert page.locator('#second').inner_text()=='14.32% max edge change'
    assert not same(seam,picture(page))
    page.locator('#method').select_option('unwrapped')
    assert same(seam,picture(page))
    seek(page,43.25)
    fractional = picture(page)
    seek(page,123)
    seek(page,43.25)
    assert same(fractional,picture(page))
    assert page.evaluate("""()=>{
        const real = window.requestAnimationFrame
        let callback
        try {
            window.requestAnimationFrame = fn => {callback=fn;return 0}
            const early = performance.now()-10
            document.querySelector('#reverse').click()
            callback(early)
            document.querySelector('#reverse').click()
            return document.querySelector('#stage').dataset.frame
        } finally {window.requestAnimationFrame=real}
    }""")=='43.25'
    stage.scroll_into_view_if_needed()
    box = stage.bounding_box()
    client = page.context.new_cdp_session(page)
    for i in range(9):
        client.send('Input.dispatchTouchEvent',dict(type='touchStart' if i==0 else 'touchMove',
            touchPoints=[dict(x=box['x']+box['width']*(.2+i*.05),y=box['y']+box['height']*.5)]))
    client.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    yaw = stage.get_attribute('data-yaw')
    assert float(yaw)>100 and stage.get_attribute('data-frame')=='43.25'
    page.locator('#reverse').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)<40')
    page.locator('#reverse').tap()
    stopped = float(stage.get_attribute('data-frame'))
    assert stopped<40 and stopped%1==.25
    page.locator('#play').tap()
    page.wait_for_function('Number(document.querySelector("#stage").dataset.frame)>'+str(stopped))
    page.locator('#play').tap()
    assert stage.get_attribute('data-yaw')==yaw
    page.locator('#peak').tap()
    page.locator('#front').tap()
    assert same(seam,picture(page))
    assert not problems,problems

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',args=['--enable-gpu'])
    print('Chrome',browser.version)
    for w,h in ((320,720),(390,844),(844,390),(768,1024),(1280,870)):
        page = browser.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce')
        exercise(page)
        print(w,h,'seam, far side, fractional seek, touch orbit, reverse, resume and pixel return passed',flush=True)
        page.close()
    page = browser.new_page(viewport=dict(width=390,height=844))
    page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
    page.goto(root+'pressure/')
    page.wait_for_function('document.querySelector("#failure img").naturalWidth>0')
    assert not any(page.locator(el).is_visible() for el in ['#tools','#controls','#stage'])
    print('Held render fallback passed')
    browser.close()

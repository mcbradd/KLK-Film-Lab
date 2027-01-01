"""Replay the original miniature with local Chrome. Pass a site root as argument."""
import sys
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import io
root=sys.argv[1].rstrip('/')+'/'
def still(p):
    img=Image.open(io.BytesIO(p.locator('#stage').screenshot())).convert('RGB')
    # Ignore the antialiased CSS border and caption above the 3D view.
    return img.crop((3,44,img.width-3,img.height-9))
def different(a,b):
    return ImageChops.difference(a,b).getbbox() is not None
def visit(p):
    problems=[]
    p.on('pageerror',lambda ex:problems.append(str(ex)))
    p.on('response',lambda r:problems.append(r.url) if r.status>=400 else None)
    p.goto(root+'inertia/')
    p.wait_for_selector('#stage[data-frame="12"]')
    return problems
with sync_playwright() as pw:
    br=pw.chromium.launch(channel='chrome',args=['--enable-gpu'])
    for w,h in ((320,720),(390,844),(844,390),(768,1024),(1280,870)):
        p=br.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce')
        problems=visit(p)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        stage=p.locator('#stage')
        assert stage.get_attribute('data-kind')=='cloth'
        cloth=still(p)
        p.locator('#hair').tap()
        assert stage.get_attribute('data-kind')=='hair'
        hair=still(p)
        assert different(hair,cloth)
        slider=p.locator('#damp')
        slider.press('End')
        assert slider.input_value()=='11' and different(still(p),hair)
        slider.press('Home')
        assert slider.input_value()=='2'
        for _ in range(3):slider.press('ArrowRight')
        assert not different(still(p),hair)
        p.locator('#frame').press('Home')
        assert stage.get_attribute('data-frame')=='0'
        p.locator('#play').tap()
        p.wait_for_function('Number(document.querySelector("#stage").dataset.frame)>12')
        p.locator('#play').tap()
        stopped=stage.get_attribute('data-frame')
        assert 12<int(stopped)<72
        stage.press('ArrowLeft')
        assert stage.get_attribute('data-yaw')=='-10'
        stage.press('Home')
        stage.scroll_into_view_if_needed()
        box=stage.bounding_box();cx=box['x']+box['width']*.32;cy=box['y']+box['height']*.5
        dev=p.context.new_cdp_session(p)
        for j in range(8):
            dev.send('Input.dispatchTouchEvent',dict(type='touchMove' if j else 'touchStart',touchPoints=[dict(x=cx+j*box['width']*.05,y=cy)]))
        dev.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        assert abs(float(stage.get_attribute('data-yaw')))>60 and stage.get_attribute('data-frame')==stopped
        angle=stage.get_attribute('data-yaw')
        p.locator('#play').tap()
        p.wait_for_function('document.querySelector("#stage").dataset.frame==="72"',timeout=6000)
        assert stage.get_attribute('data-yaw')==angle
        p.locator('#reset').tap()
        p.locator('#hold').tap()
        assert not different(still(p),hair)
        p.locator('#cloth').tap()
        assert not different(still(p),cloth)
        assert not problems,problems
        print(w,h,'touch, playback, damping, camera and restored images passed',flush=True)
        p.close()
    p=br.new_page(viewport=dict(width=390,height=844))
    p.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
    p.goto(root+'inertia/')
    p.wait_for_selector('#failure img')
    p.wait_for_function('document.querySelector("#failure img").naturalWidth>0')
    assert not p.locator('#stage').is_visible() and not p.locator('#tools').is_visible()
    print('Held render fallback passed',flush=True)
    br.close()

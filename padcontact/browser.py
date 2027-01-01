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

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    for width,height in [(1200,860),(390,844),(320,568),(740,390)]:
        page=browser.new_page(viewport=dict(width=width,height=height),has_touch=width<800)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(root+'padcontact/')
        stage=page.locator('#stage')
        stage.wait_for(timeout=5000)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.click('#half')
        assert abs(float(page.get_attribute('#first','data-lower'))-.428615)<.001
        assert abs(float(page.get_attribute('#second','data-lower'))-.036)<.001
        image=picture(stage)
        assert image.width<=width and image.height<=height
        if '--capture' in sys.argv:
            image.save(f'proof/bent{width}.png')
            if width==1200:
                image.save('padcontact/held.webp',quality=94)
        page.click('#start')
        assert page.get_attribute('#first','data-lower')==page.get_attribute('#second','data-lower')
        if '--capture' in sys.argv: picture(stage).save(f'proof/open{width}.png')
        page.click('#half')
        page.click('#front')
        stage.press('ArrowLeft')
        assert stage.get_attribute('data-yaw')=='-10'
        page.click('#reset')
        page.click('#start')
        page.locator('#frame').press('ArrowRight')
        assert stage.get_attribute('data-frame')=='1'
        page.click('#start')
        page.click('#play')
        page.wait_for_function("Number(document.querySelector('#stage').dataset.frame)>0")
        page.click('#half')
        assert not errors,errors
        if '--capture' in sys.argv:
            page.click('#side')
            picture(stage).save(f'proof/side{width}.png')
        page.close()
        fallback=browser.new_page(viewport=dict(width=width,height=height),java_script_enabled=False)
        fallback.goto(root+'padcontact/')
        assert fallback.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#failure img").naturalWidth>0')
        fallback.close()
        print(width,height,'passed')
    browser.close()

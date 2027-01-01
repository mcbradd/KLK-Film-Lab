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
        page.goto(root+'fingertip/')
        stage=page.locator('#stage')
        stage.wait_for(timeout=5000)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for angle,volume in [(120,25),(90,50)]:
            page.select_option('#angle',label=f'{angle}°')
            page.click('#half')
            assert abs(float(page.get_attribute('#first','data-volume'))-volume)<.001
            assert abs(float(page.get_attribute('#second','data-volume'))-100)<.001
            image=picture(stage)
            assert image.width<=width and image.height<=height
            if '--capture' in sys.argv:
                image.save(f'{width}-{angle}.png')
                if width==1200 and angle==120:
                    image.save('fingertip/held.webp',quality=94)
            page.click('#dip')
            assert float(page.get_attribute('#second','data-volume'))<100
        page.click('#front')
        stage.press('ArrowLeft')
        assert stage.get_attribute('data-yaw')=='-10'
        page.click('#reset')
        page.click('#start')
        page.click('#play')
        page.wait_for_function("Number(document.querySelector('#stage').dataset.frame)>0")
        page.click('#half')
        assert not errors,errors
        page.close()
        fallback=browser.new_page(viewport=dict(width=width,height=height),java_script_enabled=False)
        fallback.goto(root+'fingertip/')
        assert fallback.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#failure img").naturalWidth>0')
        fallback.close()
        print(width,height,'passed')
    browser.close()

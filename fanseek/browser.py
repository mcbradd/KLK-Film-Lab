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
        page.goto(root+'fanseek/')
        stage=page.locator('#stage')
        stage.wait_for(timeout=5000)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.click('#half')
        assert stage.get_attribute('data-frame')=='31.875'
        image=picture(stage)
        assert image.width<=width and image.height<=height
        if '--capture' in sys.argv:
            image.save(f'proof/fan{width}.png')
            if width==1200:
                image.save('fanseek/held.webp',quality=94)
        view=page.locator('.viewport')
        original=picture(view)
        page.select_option('#method','full')
        assert page.locator('#storage').inner_text()=='2,371,068 bytes'
        assert max(x[1] for x in ImageChops.difference(original,picture(view)).getextrema())<=1
        page.select_option('#method','packed')
        assert page.locator('#storage').inner_text()=='2,011,971 bytes'
        assert stage.get_attribute('data-total')=='2'
        page.select_option('#block','4')
        assert max(x[1] for x in ImageChops.difference(original,picture(view)).getextrema())<=1
        stage.press('ArrowRight')
        assert stage.get_attribute('data-total')=='2' and stage.get_attribute('data-decoded')=='0'
        page.click('#jump')
        assert stage.get_attribute('data-frame')!='31.875'
        page.click('#half')
        page.click('#front')
        stage.press('ArrowLeft')
        assert stage.get_attribute('data-yaw')=='-10'
        page.click('#reset')
        page.click('#start')
        page.locator('#frame').press('ArrowRight')
        assert stage.get_attribute('data-frame')=='0.0625'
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
        fallback.goto(root+'fanseek/')
        assert fallback.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#failure img").naturalWidth>0')
        fallback.close()
        print(width,height,'passed')
    browser.close()

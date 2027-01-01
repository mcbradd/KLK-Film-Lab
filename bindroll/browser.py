"""Use Python, Playwright and Chrome. Supply the site root as the first argument."""
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = sys.argv[1].rstrip('/') + '/'
data = json.loads(Path(__file__).with_name('result.json').read_bytes())

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    for width in (320, 390, 768, 1280):
        page = browser.new_page(viewport={'width':width, 'height':850},
                                has_touch=True, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(r.url) if r.status>=400 else None)
        page.goto(root+'appendix.html#bindroll')
        page.wait_for_selector('#plot[data-study="bindroll"]>div')
        assert page.locator('#plot').evaluate('e=>e.scrollWidth<=e.clientWidth')
        page.locator('#demo').tap()
        page.wait_for_selector('#stage[data-yaw="0"]')
        assert page.url == root+'bindroll/'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        stage = page.locator('#stage')
        frame = page.locator('#frame')
        roll = page.locator('#roll')
        assert frame.input_value()=='30'
        assert page.locator('#copy').inner_text()=='238.7 mm off'
        assert page.locator('#play').inner_text()=='Play'
        front = stage.screenshot()
        page.locator('#side').tap()
        assert stage.get_attribute('data-yaw')=='66'
        side = stage.screenshot()
        assert side!=front
        stage.press('ArrowRight')
        assert stage.get_attribute('data-yaw')=='71'
        stage.press('ArrowLeft')
        assert frame.input_value()=='30'
        frame.press('Home')
        assert page.locator('#copy').inner_text()=='On target'
        assert page.locator('#bend').inner_text()=='0.0° bend'
        page.locator('#snap').tap()
        assert page.locator('#bend').inner_text()=='84.0° bend'
        roll.press('Home')
        assert page.locator('#copy').inner_text()=='On target'
        roll.press('End')
        assert page.locator('#copy').inner_text()=='337.6 mm off'
        assert page.locator('#rebased').inner_text()=='On target'
        roll.evaluate("e=>{e.value=60;e.dispatchEvent(new Event('input'))}")
        assert stage.screenshot()==side
        page.locator('#front').press('Enter')
        assert stage.screenshot()==front
        coords=stage.bounding_box()
        x,y = coords['x']+28,coords['y']+72
        touch=page.context.new_cdp_session(page)
        def finger(kind, x, y):
            pts=[] if kind=='touchEnd' else [{'x':x,'y':y}]
            touch.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts})

        # Tap Play immediately after release, before any wait or locator lookup.
        button=page.locator('#play').bounding_box()
        page.evaluate('''() => {
          window.playClicks=0
          document.querySelector('#play').addEventListener('click',()=>playClicks++)
        }''')
        for n,direction in enumerate((1,-1)):
            start=x+100
            before=stage.get_attribute('data-yaw')
            for kind,dx in [('touchStart',0),('touchMove',32),('touchMove',86),('touchEnd',0)]:
                finger(kind,start+direction*dx,y)
            finger('touchStart',button['x']+32,button['y']+20)
            finger('touchEnd',0,0)
            page.wait_for_function('Number(document.querySelector("#frame").value)>30',timeout=3000)
            yaw=stage.get_attribute('data-yaw')
            assert yaw!=before and page.locator('#play').inner_text()=='Pause'
            page.locator('#play').tap()
            assert stage.get_attribute('data-yaw')==yaw
            assert page.locator('#play').inner_text()=='Play'
            assert page.evaluate('playClicks')==2*(n+1)
            page.locator('#snap').press('Enter')
        page.locator('#straight').press('Space')
        assert frame.input_value()=='0'
        page.locator('#play').press('Space')
        assert int(frame.input_value())<14
        page.locator('#snap').press('Enter')
        assert frame.input_value()=='30'
        assert page.locator('#play').inner_text()=='Play'
        page.locator('#front').press('Enter')
        assert stage.screenshot()==front
        trial=data['trials'][2]
        rows=page.evaluate("""() => {
          const slider=document.querySelector('#frame')
          return Array.from({length:61},(_,i)=>{
            slider.value=(i*19+11)%61
            slider.dispatchEvent(new Event('input'))
            return ['copy','rebased'].map(k=>{const v=document.getElementById(k).value;return v==='On target'?0:parseFloat(v)})
          })
        }""")
        for i, row in enumerate(rows):
            assert all(abs(a-b)<.051 for a,b in zip(row,trial['trace'][(i*19+11)%61]))
        frame.press('End')
        assert page.locator('#copy').inner_text()=='On target'
        page.locator('#play').press('Enter')
        page.wait_for_function('Number(document.querySelector("#frame").value)<30')
        page.locator('#snap').press('Enter')
        if width==320:
            page.set_viewport_size({'width':320,'height':568})
            for index in (0,1,2):
                page.evaluate('window.scrollTo(0,0)')
                rect=page.locator('.viewport').nth(index).bounding_box()
                y=rect['y']+40
                finger('touchStart',110,y)
                for dy in range(15,91,15):
                    finger('touchMove',110,y-dy)
                page.wait_for_timeout(120)
                finger('touchEnd',0,0)
                page.wait_for_function('window.scrollY>20',timeout=2000)
        assert not errors,errors
        page.close()
    page=browser.new_page()
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl2'?null:get.call(this,k,...a)}""")
    page.goto(root+'bindroll/')
    page.wait_for_function('document.querySelector("#still").naturalWidth>0')
    assert page.locator('#fallback').is_visible() and not page.locator('#play').is_visible()
    browser.close()
    print('Bind roll passed four widths, 61 scrambled poses each, synchronized orbit, playback, touch and fallback.')

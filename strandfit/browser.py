"""Check the synthetic CPU calculation and controls in Chrome. Optionally supply a new screenshot directory."""
import json
import sys
from pathlib import Path

out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out: out.mkdir(exist_ok=False,parents=True)
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(root),**kwargs)
    def log_message(self,*args):
        pass

expected=json.loads((root/'result.json').read_text(encoding='utf8'))
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
    worker=Thread(target=server.serve_forever,daemon=True)
    worker.start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome')
            page=browser.new_page()
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            result=page.evaluate("async()=> (await import('./test.mjs')).run()")
            for a,b in zip(expected['rows'],result['rows']):
                assert a.pop('maxLength')<1e-10 and b.pop('maxLength')<1e-10
            assert result==expected
            print('Chrome',browser.version,'reproduced all rounded metrics and counts.')
            errors=[]
            for width,height in [(960,870),(320,720),(390,844)]:
                page=browser.new_page(viewport=dict(width=width,height=height),has_touch=True,
                                      device_scale_factor=1,reduced_motion='reduce')
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                page.wait_for_function('document.querySelector("#frame").value==="8.625"')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                assert page.locator('#sample').text_content()=='Link 10 is 0.0135 mm inside the sphere.'
                canvas=page.locator('#view')
                first=canvas.evaluate("c=>c.toDataURL()")
                if out: page.screenshot(path=str(out/f'{width}.png'),full_page=True)
                assert page.locator('#degrees').text_content()=='0\u00b0'
                assert page.locator('#rows .hit').text_content()=='\u22120.0135'
                assert page.locator('#right').text_content()=='+0.2 mm'
                point=json.loads(canvas.get_attribute('data-point'))
                assert 0<float(page.locator('#marker').evaluate('m=>parseFloat(m.style.left)'))<50
                page.locator('#angular').tap()
                assert page.locator('#sample').text_content()=='Link 10 is 0.0799 mm clear of the sphere.'
                assert float(page.locator('#marker').evaluate('m=>parseFloat(m.style.left)'))>50
                assert canvas.evaluate("c=>c.toDataURL()")!=first
                page.locator('#source').tap()
                assert '0.0136 mm clear' in page.locator('#sample').text_content()
                page.locator('#endpoint').tap()
                assert canvas.evaluate("c=>c.toDataURL()")==first
                page.locator('#next').tap()
                assert page.locator('#right').text_content()=='+0.2 mm'
                assert '0.0581 mm clear' in page.locator('#sample').text_content()
                page.locator('#time').press('ArrowLeft')
                assert canvas.evaluate("c=>c.toDataURL()")==first
                page.locator('#yaw').press('End')
                assert page.locator('#degrees').text_content()=='180°'
                assert json.loads(canvas.get_attribute('data-point'))==point
                assert canvas.evaluate("c=>c.toDataURL()")!=first
                page.locator('#reset').tap()
                canvas.scroll_into_view_if_needed()
                box=canvas.bounding_box()
                x,y=box['x']+40,box['y']+35
                page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+60,y,steps=4);page.mouse.up()
                assert page.locator('#degrees').text_content()!='0°'
                assert json.loads(canvas.get_attribute('data-point'))==point
                page.locator('#time').press('Home')
                assert page.locator('#frame').text_content()=='0.000'
                page.locator('#play').tap()
                page.wait_for_function('parseFloat(document.querySelector("#frame").value)>1')
                page.locator('#play').tap()
                assert page.locator('#play').text_content()=='Play'
                page.locator('#time').press('End')
                assert page.locator('#frame').text_content()=='48.000'
                page.locator('#next').tap()
                assert page.locator('#frame').text_content()=='0.125'
                page.locator('#reset').tap()
                assert canvas.evaluate("c=>c.toDataURL()")==first
                page.close()
            assert not errors,errors
            print('Desktop and emulated touch checks passed')
            browser.close()
    finally:
        server.shutdown()
        worker.join()

"""Run the synthetic timing controls in Chrome. Supply a site root to verify a deployment."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
EXPECTED = json.loads((ROOT / "result.json").read_text(encoding="utf8"))

class Server(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def measure(page):
    return page.evaluate("""async () => {
      const {run,verifyCapture} = await import('./test.mjs')
      const {begin, position} = await import('./clock.mjs')
      const capture = await fetch('./browser.json')
      if (capture.ok) verifyCapture(await capture.json())
      const traces = []
      for (let i=0; i<24; i++) {
        const held = [84.5, 298.25, 359.75][i%3]
        const rate = [.25,1,2][Math.floor(i/3)%3]
        const trial = await new Promise(resolve => {
          let anchor, originStamp
          requestAnimationFrame(stamp => {
            originStamp = stamp
            anchor = begin(held, performance.now(), rate)
          })
          requestAnimationFrame(stamp => {
            const first = [position(anchor,stamp,false),position(anchor,stamp,true)]
            requestAnimationFrame(next => {
              const fresh = [position(anchor,next,false),position(anchor,next,true)]
              resolve({held,rate,originStamp,origin:anchor.origin,stamp,next,first,fresh})
            })
          })
        })
        traces.push(trial)
      }
      return {result:run(), traces}
    }""")

def validate(page, target):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('requestfailed', lambda request: errors.append(request.url))
    response = page.goto(target)
    assert response and response.ok
    rows = page.locator('#rows tr')
    rows.nth(1).wait_for()
    assert rows.first.get_attribute('data-raw') == '84.116'
    assert rows.first.get_attribute('data-clamped') == '84.5'
    assert rows.nth(1).get_attribute('data-clamped') == '84.884'
    for interval in [8,16,24,33,50]:
        page.locator('#interval').select_option(str(interval))
        for speed in ['.25','1','2']:
            page.locator('#rate').select_option(speed)
            assert float(rows.first.get_attribute('data-elapsed')) == -interval
            assert float(rows.first.get_attribute('data-clamped')) == 84.5
    page.locator('#held').press('End')
    assert rows.count() == 0
    page.locator('#held').press('Home')
    page.locator('#held').press('ArrowRight')
    assert float(rows.first.get_attribute('data-clamped')) == .125
    page.locator('#held').press('End')
    page.locator('#held').press('ArrowLeft')
    assert float(rows.nth(1).get_attribute('data-clamped')) == 360
    page.locator('#native').click()
    page.locator('#held').press('Home')
    page.wait_for_timeout(70)
    assert float(rows.first.get_attribute('data-clamped')) == 0
    page.locator('#native').click()
    rows.nth(1).wait_for()
    for width, height in [(320,568),(390,844),(844,390),(1280,720)]:
        page.set_viewport_size({'width':width,'height':height})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    result = measure(page)
    assert result['result'] == EXPECTED
    traces = result['traces']
    assert len(traces) == 24
    for row in traces:
        assert row['originStamp'] == row['stamp']
        assert row['next'] >= row['stamp']
        assert row['first'][1] >= row['held']
        if row['stamp'] < row['origin']:
            assert row['first'][0] < row['held'] and row['first'][1] == row['held']
        if row['next'] >= row['origin']:
            assert row['fresh'][0] == row['fresh'][1]
    assert not errors, errors
    return traces

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Server, directory=str(ROOT))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    url = sys.argv[1].rstrip('/')+'/rafresume/' if len(sys.argv)>1 else f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as api:
        browser = api.chromium.launch(channel='chrome', headless=True, args=['--disable-gpu'])
        try:
            page = browser.new_page(viewport={'width':1024,'height':768})
            traces = validate(page, url)
            stale = sum(row['stamp'] < row['origin'] for row in traces)
            backwards = sum(row['first'][0] < row['held'] for row in traces)
            guarded = sum(row['first'][1] < row['held'] for row in traces)
            fresh = sum(row['next'] >= row['origin'] for row in traces)
            data = dict(chrome=browser.version, observations=len(traces), stale=stale,
                        backwards=backwards, guarded=guarded, fresh=fresh, traces=traces)
            if len(sys.argv)==1:
                (ROOT / 'browser.json').write_text(json.dumps(data, indent=2)+'\n', encoding='utf8')
            print(json.dumps({k:v for k,v in data.items() if k!='traces'}))
        finally:
            browser.close()
    server.shutdown()

"""Run with python browser.py http://localhost:8000/coverage2026/ [new-output-folder]."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url=sys.argv[1].rstrip('/')+'/'
out=Path(sys.argv[2]) if len(sys.argv)>2 else None
if out:
    out.mkdir(parents=True,exist_ok=False)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    errors=[]
    for width,height in [(960,860),(320,720)]:
        page=browser.new_page(viewport=dict(width=width,height=height),has_touch=True,
                              reduced_motion='reduce',device_scale_factor=1)
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('response',lambda response:errors.append(response.url) if response.status>=400 else None)
        page.goto(url)
        page.wait_for_function('document.querySelector("#frame").value==="12 / 47"')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if out:
            page.screenshot(path=str(out/f'{width}.png'),full_page=True)
        view=page.locator('#candidate')
        start=view.screenshot()
        page.locator('#time').press('Home')
        assert page.locator('#frame').text_content()=='0 / 47'
        page.locator('#time').press('End')
        assert page.locator('#frame').text_content()=='47 / 47'
        page.locator('#blink').tap()
        assert page.locator('#frame').text_content()=='23 / 47'
        assert start!=view.screenshot()
        if out and width==960:
            page.screenshot(path=str(out/'blink.png'),full_page=True)
        page.locator('#reset').tap()
        assert view.screenshot()==start
        page.locator('#failure').tap()
        assert page.locator('#detail').is_visible()
        assert page.locator('#frame').text_content()=='43 / 47'
        assert page.evaluate('''[...document.querySelectorAll('figure canvas')].every(c=>{
            const r=c.getBoundingClientRect(), parent=c.parentElement.getBoundingClientRect()
            const marker=getComputedStyle(c.parentElement,'::after')
            return marker.content!=='none' &&
                Math.abs(parent.left+parseFloat(marker.left)-r.left-r.width*74.5/112)<.5 &&
                Math.abs(parent.bottom-parseFloat(marker.bottom)-r.bottom+r.height*53.5/72)<.5
        })''')
        if out:
            page.screenshot(path=str(out/f'missed-{width}.png'),full_page=True)
        page.locator('#angle').press('End')
        assert page.locator('#degrees').text_content()=='180°'
        assert not page.locator('#detail').is_visible()
        assert view.screenshot()!=start
        page.locator('#reset').tap()
        page.locator('#play').tap()
        page.wait_for_function('parseInt(document.querySelector("#frame").value)>13')
        page.locator('#play').tap()
        assert page.locator('#play').text_content()=='Play'
        page.locator('#reset').tap()
        assert view.screenshot()==start
        if width==960:
            result=page.evaluate("async()=> (await import('./measure.mjs')).measure()")
            result['browser']='Chrome '+browser.version
        page.close()
    assert not errors,errors
    browser.close()
if out:
    (out/'result.json').write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8')
print(result['browser'],result['renderer'],result['checks'],result['hidden'])
for j,mode in enumerate(result['modes']):
    rows=[r[3+j] for r in result['trace']]
    print(mode,[round(sum(r[i] for r in rows)/(141 if i==1 else 144)/255,4) for i in range(4)])
print(result['gpu'])


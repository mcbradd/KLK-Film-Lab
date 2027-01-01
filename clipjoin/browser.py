"""Verify the demo plus actual transfers between Chrome and a module worker."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1].rstrip('/') + '/clipjoin/'
out = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if out:
    out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    errors = []
    results = []
    for width, height in [(320, 720), (900, 820)]:
        page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=True)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda response: errors.append(response.url) if response.status >= 400 else None)
        page.goto(url)
        page.wait_for_function("document.querySelector('#miss').textContent === '8.117 mm'")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        before = page.locator('canvas').screenshot()
        if out:
            page.screenshot(path=str(out / f'frame-{width}.png'), full_page=True)
        page.locator('#step').tap()
        page.wait_for_function("document.querySelector('output').value==='8.0000 / 48'")
        assert page.locator('#miss').text_content() == '0.000 mm'
        assert page.locator('canvas').screenshot() != before
        page.locator('#replace').tap()
        page.wait_for_function("document.querySelector('#readout').textContent.includes('1 discarded')")
        assert page.locator('output').text_content() == '8.0000 / 48'
        page.locator('#time').press('ArrowLeft')
        page.wait_for_function("document.querySelector('#miss').textContent === '8.117 mm'")
        assert page.locator('canvas').screenshot() == before
        page.locator('#play').click()
        page.wait_for_function("parseFloat(document.querySelector('output').value)>8.125")
        page.locator('#play').click()
        assert page.locator('#play').text_content() == 'Play'
        page.locator('#time').press('End')
        page.wait_for_function("document.querySelector('output').value==='48.0000 / 48'")
        page.locator('#join').tap()
        page.wait_for_function("document.querySelector('#miss').textContent === '8.117 mm'")
        if width == 320:
            page.close()
            continue
        # Resolve only after every transfer has sent a detachment receipt.
        report = page.evaluate("""async () => {
          const {createReader}=await import('./reader.mjs')
          const runs=[]
          for(let cycle=0; cycle<3; cycle++){
            const displayed=[]
            let error
            const reader=createReader(({time,error:diff})=>{
              displayed.push(time)
              if(diff!==0)error='Pose error at '+time
            },()=>{error='Worker failed'})
            const settle=async()=>{
              const deadline=performance.now()+5000
              while(true){
                if(error)throw Error(error)
                const s=reader.status()
                if(!s.loading && s.sent===s.workerDetached && s.mainDetached===s.sent && s.owned===2) break
                if(performance.now()>deadline)throw Error(JSON.stringify(s))
                await new Promise(r=>setTimeout(r,0))
              }
            }
            // A pending seek replaced by another clip. A permissive reader
            // would briefly display 9.5. A same-clip edit must use the last time.
            reader.seek(7.9375)
            await settle()
            reader.seek(9.5); reader.seek(27.25); reader.seek(27.75)
            await settle()
            reader.seek(38.25); reader.seek(39.875)
            await settle()
            reader.seek(2); reader.seek(39.625)
            await settle()
            const head=displayed.splice(0)
            for(let i=0;i<=768;i++){
              const t=(113*i%769)/16
              reader.seek(t)
              await settle()
              if(displayed[i]!==t) throw Error('Wrong displayed time at '+i)
            }
            const result={head,frames:displayed.length,...reader.status()}
            reader.close()
            runs.push({...result,afterClose:reader.status().owned})
          }
          return runs
        }""")
        for run in report:
            assert run['head'] == [7.9375, 27.75, 39.875, 39.625], run
            assert run['frames'] == 769 and run['discarded'] == 2
            assert run['sent'] == run['mainDetached'] == run['workerDetached'] == run['accepted'] + 2
            assert run['allocatedSlots'] == 2
            assert run['owned'] == 2 and run['afterClose'] == 0
        assert report[0] == report[1] == report[2]
        results.append(report[0])
        page.close()
    assert not errors, errors
    summary = dict(chrome=browser.version, widths=[320,900], cycles=3, each=results[0])
    recorded = Path(__file__).with_suffix('.json')
    if recorded.exists():
        assert json.loads(recorded.read_text(encoding='utf8'))['each'] == summary['each']
    print(json.dumps(summary))
    browser.close()

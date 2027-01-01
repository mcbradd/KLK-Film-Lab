"""Run against a served checkout or Pages. Write screenshots outside the site."""
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = sys.argv[1].rstrip('/') + '/'
rows = json.loads(Path(__file__).with_name('result.json').read_bytes())['rows']
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    for width in (320, 390, 768, 1280):
        page = browser.new_page(viewport={'width':width,'height':850},
                                has_touch=True, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(r.url) if r.status>=400 else None)
        page.goto(root+'appendix.html#pairshift')
        page.wait_for_selector('#plot[data-study="pairshift"]>div')
        assert page.locator('#plot').evaluate('e=>e.scrollWidth<=e.clientWidth')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert page.locator('.example').get_attribute('href')=='./#play/grip'
        page.locator('#demo').tap()
        page.wait_for_selector('#scene polygon')
        assert page.url==root+'pairshift/'
        assert page.locator('#summary').inner_text()=='2 crossings · 1 new, 1 cleared'
        assert page.locator('#scene [data-state=Cleared]').get_attribute('data-pair')=='B–Q'
        page.screenshot(path=f'pair-{width}.png',full_page=True)
        slider = page.locator('#step')
        for row in rows:
            page.locator('#'+row['mode']).tap()
            assert slider.input_value()=='40'
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            actual = page.evaluate("""() => {
              const all=[]
              for(let i=0;i<=40;i++){
                const e=document.querySelector('#step')
                e.value=i
                e.dispatchEvent(new Event('input'))
                const marks=[...document.querySelectorAll('#scene [data-pair]')]
                const live=marks.filter(m=>m.dataset.state!=='Cleared')
                const ids=live.map(m=>m.dataset.pair).sort().join(' ')
                const kept=[...document.querySelectorAll('td[data-state]')].filter(c=>['New','Kept'].includes(c.textContent))
                if(!document.querySelector('#summary').textContent.startsWith(live.length+' ')||kept.length!==live.length)throw Error('ledger')
                all.push(ids)
              }
              return all
            }""")
            assert actual==row['trace'],(width,row['mode'])
        page.locator('#start').tap()
        assert slider.input_value()=='0'
        slider.press('ArrowRight')
        assert slider.input_value()=='1'
        slider.press('End')
        assert page.locator('#R').inner_text()=='New'
        slider.tap(position={'x':slider.bounding_box()['width']/2,'y':22})
        assert abs(int(slider.input_value())-20)<=1
        assert page.locator('#summary').inner_text()=='3 crossings · 1 new'
        slider.press('Home')
        assert page.locator('#R').inner_text()=='Clear'
        assert not errors,errors
        page.close()
    print(browser.version,'4 widths, 123 poses each, navigation, keyboard and emulated touch passed')
    browser.close()

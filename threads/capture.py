"""Python + Playwright. Use a private copy of the exact 09 viewer."""
import json,sys,tempfile,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
D=Path(__file__).resolve().parent
raw=Path(sys.argv[1]).read_bytes()
sha=hashlib.sha256(raw).hexdigest()
assert sha=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
mark=b'for(let P of Z)P.visible=Ie>.003;'
assert raw.count(mark)==1
insert=(D/'compact.js').read_bytes()
with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
    trial=Path(td)/'threads.html'
    trial.write_bytes(raw.replace(mark,mark+insert))
    browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
    page=browser.new_page(viewport=dict(width=1280,height=720))
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: print(m.text[:200],flush=True) if m.type=='error' else None)
    page.goto(trial.as_uri())
    page.evaluate('()=>klk.ready.then(()=>true)')
    out=page.evaluate((D/'measure.js').read_text())
    assert not errors,errors
    browser.close()
    out.update(browser=browser.version,source=sha)
    (D/'trace.json').write_text(json.dumps(out,separators=(',',':')))
    print(out['gpu'],len(out['frames']),out['pixels'][:5])

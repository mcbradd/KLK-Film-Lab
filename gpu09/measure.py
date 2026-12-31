"""Profile local r09 films after GPU clearance. Never launches without explicit --run."""
import hashlib, json, os, sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
os.environ['TEMP']=os.environ['TMP']=str(root)
files=[
    ('original',Path(os.environ['ORIGINAL_HTML']).resolve(),'53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'),
    ('inspection',Path(os.environ['INSPECTION_HTML']).resolve(),'32a0a97d2640fb5e2ed39bbe6e6919cadb8ffd30b9fdfa575e21828b9a0aa039')
]
digest=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
for name,file,expected in files:
    assert digest(file)==expected
config=dict(poses=[dict(frame=frame,yaw=yaw,pitch=0,fit=fit)
    for fit in [False,True] for frame,yaw in [(13,0),(170,90),(259,180),(307,270)]],
    blocks=6,warmup=6,timeoutMS=3000)
script=(root/'profile.js').read_text()
if __name__=='__main__':
    if sys.argv[1:] not in (['--run'],['--run','--reverse']):
        print('Prepared. No browser launched.')
        sys.exit(0)
    reverse='--reverse' in sys.argv
    prefix='reverse-' if reverse else ''
    results=[]
    with sync_playwright() as pw:
        for name,file,expected in (files[::-1] if reverse else files):
            errors=[]
            with TemporaryDirectory(dir=root,ignore_cleanup_errors=True) as tmp:
                browser=pw.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,
                    viewport=dict(width=1920,height=1080),device_scale_factor=1,
                    args=['--enable-gpu','--mute-audio'])
                try:
                    page=browser.new_page()
                    page.on('pageerror',lambda e:errors.append(str(e)))
                    page.on('requestfailed',lambda e:errors.append(e.url[:100]))
                    page.on('console',lambda e:errors.append(e.text[:180]) if e.type=='error' else None)
                    page.goto(file.as_uri())
                    page.wait_for_function('!!window.klk')
                    profile=page.evaluate('('+script+')',config)
                    profile.update(name=name,sha256=expected,bytes=file.stat().st_size,
                        chrome=browser.browser.version,scriptSha256=digest(root/'profile.js'),errors=errors)
                    print(name,profile['renderer'],profile.get('counterBits'),len(profile['groups']),flush=True)
                    results.append(profile)
                    (root/(prefix+name+'.json')).write_text(json.dumps(profile,indent=2))
                    assert not errors,errors
                    assert profile['viewport']==[1920,1080] and profile['dpr']==1
                    assert profile['ext'] and profile['counterBits']
                finally:
                    browser.close()
    (root/(prefix+'trace.json')).write_text(json.dumps(results,separators=(',',':')))

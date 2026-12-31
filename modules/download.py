import hashlib,json,os,sys,uuid
from pathlib import Path
work=Path('G:/KLK-FilmLab/modules')/uuid.uuid4().hex
work.mkdir(parents=True)
for key in ['TEMP','TMP','TMPDIR']:
    os.environ[key]=str(work)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
from playwright.sync_api import sync_playwright
viewer=Path('Senketsu-09.html').resolve()
print(work,flush=True)
errors=[]
files={}
with sync_playwright() as p:
    context=p.chromium.launch_persistent_context(str(work/'profile'),channel='chrome',
        accept_downloads=True, downloads_path=str(work),viewport={'width':1280,'height':720},
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'cache')])
    tab=context.pages[0]
    tab.on('pageerror',lambda e:errors.append(str(e)))
    tab.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    tab.goto(viewer.as_uri())
    tab.evaluate('async()=>{await klk.ready}')
    tab.click('#help')
    for name in ['Start','Mid','Final','Wings','Blade']:
        with tab.expect_download(timeout=30000) as event:
            tab.click('#save'+name.lower())
        download=event.value
        assert download.suggested_filename=='Senketsu-09-'+name+'.glb'
        file=work/download.suggested_filename
        download.save_as(file)
        files[name]=dict(bytes=file.stat().st_size,sha=hashlib.sha256(file.read_bytes()).hexdigest())
        print(name,files[name],flush=True)
    chrome=context.browser.version
    context.close()
data=dict(build=hashlib.sha256(viewer.read_bytes()).hexdigest(),chrome=chrome,files=files,errors=errors)
(work/'downloads.json').write_text(json.dumps(data,indent=2))
print(errors)

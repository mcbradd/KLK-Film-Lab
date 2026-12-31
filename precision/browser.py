"""Drive the local rail with trusted Chromium touch contacts. GPU disabled."""
from pathlib import Path
import os,json,tempfile,sys
root=Path(__file__).resolve().parent
for env in ['TMP','TEMP','TMPDIR']:os.environ[env]=str(root)
from playwright.sync_api import sync_playwright
with sync_playwright() as p,tempfile.TemporaryDirectory(dir=root,ignore_cleanup_errors=True) as tmp:
    browser=p.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,
       viewport={'width':390,'height':844},device_scale_factor=3,has_touch=True,is_mobile=True,
       args=['--disable-gpu','--disable-webgl','--disable-gpu-compositing','--disk-cache-dir='+tmp+'/cache'])
    try:
        page=browser.pages[0]
        url=sys.argv[1].rstrip('/')+'/precision/' if len(sys.argv)>1 else (root/'index.html').as_uri()
        response=page.goto(url)
        assert response and response.ok, url
        session=browser.new_cdp_session(page)
        page.set_viewport_size({'width':320,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.set_viewport_size({'width':390,'height':844})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        out={'chrome':browser.browser.version,'runs':[]}
        def send(event,x,y):
            points=[] if event in ['touchEnd','touchCancel'] else [{'id':1,'x':x,'y':y}]
            session.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=points))
        for mode in ['direct','stepped','smooth']:
            rail=page.locator('#'+mode)
            box=rail.bounding_box()
            assert box['width']==300
            left=box['x']
            cy=box['y']+22
            page.evaluate("""mode=>{
              const el=document.getElementById(mode)
              window.events=[]
              for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,e=>events.push([name,e.isTrusted,Number(el.getAttribute('aria-valuenow'))]))
            }""",mode)
            send('touchStart',left+150,cy)
            for x,dy in [(150,60),(174,60),(162,60),(174,60),(174,0)]:
                send('touchMove',left+x,cy+dy)
            send('touchEnd',0,0)
            trace=page.evaluate('events')
            assert all(r[1] for r in trace)
            assert not any(r[0]=='pointercancel' for r in trace)
            assert trace[-1][2]==trace[-2][2]
            rail.press('Home')
            assert rail.get_attribute('aria-valuenow')=='0'
            rail.press('End')
            assert rail.get_attribute('aria-valuenow')=='360'
            print(mode,trace,flush=True)
            page.evaluate('events=[]')
            send('touchStart',left+.01,cy)
            for f in range(1,361):
                send('touchMove',left+min(299.99,f*300/360),cy)
            send('touchEnd',0,0)
            sweep=page.evaluate('events')
            visited=sorted(set(r[2] for r in sweep))
            missing=sorted(set(range(361))-set(visited))
            print('frame sweep',mode,len(visited),missing[:15],flush=True)
            page.evaluate('events=[]')
            send('touchStart',left,cy)
            for x in range(1,301):send('touchMove',left+x,cy)
            send('touchEnd',0,0)
            integer=set(r[2] for r in page.evaluate('events'))
            missingInteger=sorted(set(range(361))-integer)
            print('whole pixels',mode,len(integer),flush=True)
            if mode!='direct':
                for f in missingInteger:
                    x=int(f*300/360)
                    send('touchStart',left+x,cy)
                    send('touchMove',left+x,cy+60)
                    send('touchMove',left+x+2,cy+60)
                    send('touchEnd',0,0)
                selected=set(r[2] for r in page.evaluate('events'))
                integer.update(selected)
            print('integer plus fine',mode,len(integer),flush=True)
            out['runs'].append(dict(mode=mode,events=trace,visited=len(visited),missing=missing,
               integerSweep=361-len(missingInteger),integerFine=len(integer),integerMissing=sorted(set(range(361))-integer)))
        assert not errors,errors
        if len(sys.argv)>1:
            expected=json.loads((root/'browser.json').read_text())
            assert out['runs']==expected['runs'], 'Touch trace differs from the recorded run'
            print('Browser touch traces matched',out['chrome'])
        else:
            (root/'browser.json').write_text(json.dumps(out,indent=2)+'\n')
    finally:browser.close()

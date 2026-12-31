"""Run build_review.py then rates.py from the DCC directory in a disposable copy."""
import json, hashlib, wave, sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
film=Path('Senketsu-09.html').resolve()
wav=Path('.dcc/movie/r09/Foley.wav')
digest=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
assert digest(film)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
with wave.open(str(wav),'rb') as track:
    source=dict(sha256=digest(wav),samples=track.getnframes(),hz=track.getframerate(),duration=track.getnframes()/track.getframerate())
observe="""
window.rows=[];window.events=[];window.phase='cold';
const native=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
    const promise=native.call(this);
    if(this===window.track){
        const row={event:'play',ms:performance.now(),gesture:navigator.userActivation.hasBeenActive,phase};
        events.push(row);
        promise.then(()=>row.status='fulfilled',error=>row.status=error.name);
    }
    return promise
}
window.Audio=new Proxy(Audio,{construct(target,args){
    const track=window.track=Reflect.construct(target,args);
    for(const event of ['loadedmetadata','canplay','playing','pause','seeking','seeked','ended','error']) {
        track.addEventListener(event,()=>events.push({event,ms:performance.now(),phase,position:track.currentTime}));
    }
    return track;
}});
window.addEventListener('klk-ready',()=>{
    window.readyMs=performance.now();
    const step=(ts=performance.now())=>{
        const state=klk.snapshot();
        rows.push({ms:performance.now(),raf:ts,phase,frame:state.frame,playing:state.playing,yaw:state.yaw,
            speed:state.speed,rate:track.playbackRate,ended:track.ended,media:track.currentTime,paused:track.paused,muted:track.muted,
            seeking:track.seeking,ready:track.readyState,gesture:navigator.userActivation.hasBeenActive});
        requestAnimationFrame(step);
    };
    step();
    if(window.blocked)klk.play();
},{once:true});
"""
errors=[]
result=dict(film=digest(film),source=source,runs=[])
with sync_playwright() as pw:
    for variant in sys.argv[1:]:
      for blocked in (False,True):
        with TemporaryDirectory(dir=root) as tmp:
            ctx=pw.chromium.launch_persistent_context(tmp,headless=True,channel='chrome',viewport={'width':1280,'height':720},
                 device_scale_factor=1,ignore_default_args=['--autoplay-policy=no-user-gesture-required'],
                 args=['--mute-audio','--enable-gpu','--autoplay-policy=user-gesture-required'])
            page=ctx.new_page()
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.add_init_script('window.blocked='+json.dumps(blocked)+';'+observe)
            session=ctx.new_cdp_session(page)
            def read(expr):
                data=session.send('Runtime.evaluate',dict(expression=expr,returnByValue=True,userGesture=False,awaitPromise=True))
                assert 'exceptionDetails' not in data,data.get('exceptionDetails')
                return data['result'].get('value')
            def phase(name):
                read('window.phase='+json.dumps(name))
            def wait(ms):
                page.wait_for_timeout(ms)
            viewer=Path(tmp)/'candidate.html'
            src=film.read_text(encoding='utf8')
            before=src[src.index('function Sd(){if(sn)'):src.index('var Cw=',src.index('function Sd(){if(sn)'))]
            after='''let rejected=false,pending=null;
            function soundLabel(){
                const b=fe("audio"),label=(rejected?"Retry":sn.muted?"Unmute":"Mute")+" effects";
                b.title=label+" (M)";b.setAttribute("aria-label",label);Pn(b,!rejected&&!sn.muted)
            }
            function Sd(){
                if(!sn)return;
                const target=O.frame/Ln;
                if(!O.playing||ss||Ht||sn.muted||rejected){
                    pending=null;
                    if(!sn.paused)sn.pause();
                    return;
                }
                sn.playbackRate=O.speed;
                if(sn.paused&&!pending){
                    sn.currentTime=target;
                    const attempt=pending=sn.play();
                    attempt.then(()=>{
                        if(pending===attempt)pending=null;
                    },error=>{
                        if(pending!==attempt)return;
                        pending=null;
                        if(error.name==="NotAllowedError"&&O.playing&&!sn.muted){rejected=true;soundLabel()}
                    });
                }else if(!pending&&!sn.seeking&&Math.abs(sn.currentTime-target)>.125)sn.currentTime=target;
            }
            function sx(){if(sn){if(rejected)rejected=false;else sn.muted=!sn.muted;soundLabel();Sd()}}'''
            assert src.count(before)==1
            clock='O.frame+=e*Ln*O.speed'
            synced='O.frame=sn&&!pending&&!rejected&&!sn.paused&&!sn.seeking&&!sn.muted&&!Ht&&sn.readyState>=3&&Math.abs(sn.currentTime-O.frame/Ln)<.125?O.frame+e*Ln*O.speed+cn((sn.currentTime*Ln-O.frame-e*Ln*O.speed)*.20,-.45*e*Ln*O.speed,.45*e*Ln*O.speed):O.frame+e*Ln*O.speed'
            assert src.count(clock)==1
            if variant=='original':
                after=before
                synced=clock
            elif variant in ('timed','damped','settled','guard'):
                synced='O.frame=sn&&!pending&&!rejected&&!sn.paused&&!sn.seeking&&!sn.muted&&!Ht&&sn.readyState>=3&&Math.abs(sn.currentTime-O.frame/Ln)<.125?O.frame+e*Ln*O.speed+cn((sn.currentTime*Ln-O.frame-e*Ln*O.speed+cn((performance.now()-s)*.001,0,e)*Ln*O.speed)*.20,-.45*e*Ln*O.speed,.45*e*Ln*O.speed):O.frame+e*Ln*O.speed'
                after=after.replace('if(sn.paused&&!pending){','if(sn.ended&&target>=sn.duration-.125)return; if(sn.paused&&!pending){')
            if variant=='guard':
                synced=clock
            if variant=='damped':
                synced=synced.replace('cn((performance.now()-s)*.001,0,e)*Ln*O.speed','(e+cn((performance.now()-s)*.001,0,e))*Ln*O.speed').replace(')*.20,-.45*e*Ln*O.speed,.45*e*Ln*O.speed',')*.06,-.08*e*Ln*O.speed,.08*e*Ln*O.speed')
                after=after.replace('if(sn.ended&&target>=sn.duration-.125)return;', 'if(sn.ended&&target>=sn.duration-.125)return;')
            if variant=='settled':
                after=after.replace('let rejected=false,pending=null;', 'let rejected=false,pending=null,settling=0;').replace('if(pending===attempt)pending=null;', 'if(pending===attempt){pending=null;settling=6;}')
                synced='O.frame=sn&&!pending&&!rejected&&!sn.paused&&!sn.seeking&&!sn.muted&&!Ht&&sn.readyState>=3&&settling>0&&Math.abs(sn.currentTime-O.frame/Ln)<.125?(settling--,O.frame+e*Ln*O.speed+cn((sn.currentTime*Ln-O.frame)*.22,-.55*e*Ln*O.speed,.55*e*Ln*O.speed)):O.frame+e*Ln*O.speed'
            viewer.write_text(src.replace(before,after).replace(clock,synced),encoding='utf8')
            result['candidate']=digest(viewer)
            if variant=='review':
                viewer=root/'Senketsu-09-Recovery.html'
                assert digest(viewer)=='bd76f0f280761ddf4967938469bea9ba332727d8bc6ba4d63f9c019c577872c2'
            page.goto(viewer.as_uri())
            for _ in range(120):
                if read('!!window.readyMs'):break
                wait(100)
            assert read('!!window.readyMs')
            if blocked:
                wait(500)
                assert not read('navigator.userActivation.hasBeenActive')
                phase('pauseDenied')
                page.keyboard.press('Space')
                wait(250)
                phase('retryPaused')
                page.keyboard.press('m')
                wait(250)
                phase('resumeDenied')
                page.keyboard.press('Space')
                wait(550)
            else:
                def seek(frame):
                    page.mouse.move(640,694)
                    rect=page.locator('#seek').bounding_box()
                    page.mouse.click(rect['x']+rect['width']*frame/360,rect['y']+rect['height']*.5)
                for rate in ['.25','.5','1','1.5','2']:
                    phase(rate+'-setup')
                    page.locator('#speed').select_option(rate)
                    assert read('klk.snapshot().speed')==float(rate)
                    seek(145)
                    phase(rate+'-start')
                    page.keyboard.press('Space')
                    wait(850)
                    phase(rate+'-rollback')
                    seek(95)
                    wait(850)
                    phase(rate+'-end')
                    seek(356)
                    for _ in range(45):
                        if not read('klk.snapshot().playing'):break
                        wait(100)
                    wait(180)
                    phase(rate+'-replay')
                    page.keyboard.press('Space')
                    wait(600)
                    phase(rate+'-pause')
                    page.keyboard.press('Space')
                    wait(180)
                    print(variant,rate,read('rows.at(-1)'),flush=True)
            data=read('({rows,events,readyMs,duration:track.duration,label:document.querySelector("#audio").title})')
            data['blocked']=blocked; data['variant']=variant; data['hash']=digest(viewer)
            data['gpu']=read("(()=>{const gl=document.querySelector('#film').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})()")
            data['audioHash']=read("""(async()=>{const bytes=await (await fetch(track.src)).arrayBuffer();return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')})()""")
            assert data['audioHash']==source['sha256']
            result['browser']=ctx.browser.version if ctx.browser else None
            result['runs'].append(data)
            print(blocked,len(data['rows']),data['duration'],data['rows'][-1],flush=True)
            ctx.close()
      assert not errors,errors
      (root/('rates-'+variant+'.json')).write_text(json.dumps(dict(result,runs=[r for r in result['runs'] if r['variant']==variant]),separators=(',',':')))

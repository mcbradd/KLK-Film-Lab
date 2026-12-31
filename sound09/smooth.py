"""Run from DCC. Keep local traces and temporary files in G:/KLK-FilmLab/audio09."""
import json, hashlib, wave, sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
root=Path('G:/KLK-FilmLab/audio09')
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
    const step=()=>{
        const state=klk.snapshot();
        rows.push({ms:performance.now(),phase,frame:state.frame,playing:state.playing,yaw:state.yaw,
            speed:state.speed,media:track.currentTime,paused:track.paused,muted:track.muted,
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
            viewer.write_text(src.replace(before,after).replace(clock,synced),encoding='utf8')
            result['candidate']=digest(viewer)
            page.goto(viewer.as_uri())
            for _ in range(120):
                if read('!!window.readyMs'):break
                wait(100)
            assert read('!!window.readyMs')
            if blocked:
                wait(800)
                assert not read('navigator.userActivation.hasBeenActive')
                print('blocked',read('events.slice(0,6)'),flush=True)
                phase('gestureRetry')
                page.keyboard.press('m')
                wait(900)
            else:
                phase('start')
                page.keyboard.press('Space')
                wait(1350)
                phase('orbit')
                page.mouse.move(440,340)
                page.mouse.down()
                for i in range(1,25):
                    page.mouse.move(440+i*16,340+i*2)
                    wait(30)
                page.mouse.up()
                wait(500)
                phase('pause')
                page.keyboard.press('Space')
                wait(750)
                phase('pausedSeek')
                page.mouse.move(640,694)
                wait(150)
                seek=page.locator('#seek').bounding_box()
                page.mouse.click(seek['x']+seek['width']*.48,seek['y']+seek['height']*.5)
                wait(500)
                phase('resume')
                page.keyboard.press('Space')
                wait(1200)
                phase('liveSeek')
                page.mouse.move(640,694)
                wait(120)
                page.mouse.click(seek['x']+seek['width']*.75,seek['y']+seek['height']*.5)
                wait(1050)
                phase('finish')
                page.keyboard.press('Space')
                wait(250)
            data=read('({rows,events,readyMs,duration:track.duration,label:document.querySelector("#audio").title})')
            data['blocked']=blocked
            data['gpu']=read("(()=>{const gl=document.querySelector('#film').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})()")
            data['audioHash']=read("""(async()=>{const bytes=await (await fetch(track.src)).arrayBuffer();return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')})()""")
            assert data['audioHash']==source['sha256']
            result['browser']=ctx.browser.version if ctx.browser else None
            result['runs'].append(data)
            print(blocked,len(data['rows']),data['duration'],data['rows'][-1],flush=True)
            ctx.close()
assert not errors,errors
(root/'smooth.json').write_text(json.dumps(result,separators=(',',':')))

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
            page.goto(film.as_uri())
            for _ in range(120):
                if read('!!window.readyMs'):break
                wait(100)
            assert read('!!window.readyMs')
            if blocked:
                wait(800)
                assert not read('navigator.userActivation.hasBeenActive')
                print('blocked',read('events.slice(0,6)'),flush=True)
                phase('gestureMute')
                page.keyboard.press('m')
                wait(300)
                phase('gestureUnmute')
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
(root/'trace.json').write_text(json.dumps(result,separators=(',',':')))

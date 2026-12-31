"""python FilmLab/preference/measure.py Senketsu-07.html"""
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
source = Path(sys.argv[1]).read_bytes()
sha = lambda data: hashlib.sha256(data).hexdigest()
assert sha(source) == "c7d813567700e48f5ba502e6399a9487f6c8ec4b27846a06ed1a2ed8f0954aef"

def candidate(data):
    changes = [
        ('function fd(){if(Qt){if(!z.playing', '''let denied=false, pending=false;
        function showSound(){
            const button=Te("audio");
            Oi(button,!Qt.muted&&!denied);
            const label=(denied?"Retry":Qt.muted?"Unmute":"Mute")+" effects";
            button.title=label+" (M)";
            button.setAttribute("aria-label",label);
        }
        function fd(){if(Qt){if(denied||!z.playing'''),
        ('Qt.paused&&Qt.play().catch(()=>{})', '''Qt.paused&&!pending&&(pending=true,Qt.play().catch(error=>{
            if(error.name==="NotAllowedError"&&!Qt.muted&&Qt.paused&&z.playing){
                denied=true;
                showSound();
            }
        }).finally(()=>pending=false))'''),
        ('Qt.muted=!Qt.muted,Oi(Te("audio"),!Qt.muted),Te("audio").title=(Qt.muted?"Unmute":"Mute")+" effects (M)"', '''(()=>{
            if(denied)denied=false;
            else{
                Qt.muted=!Qt.muted;
                try{localStorage.setItem("klk.effects.muted",String(Qt.muted))}catch{}
            }
            showSound();
        })()'''),
        ('Qt=new Audio(ud)', '''Qt=new Audio(ud),(()=>{
            try{Qt.muted=localStorage.getItem("klk.effects.muted")==="true"}catch{}
            showSound();
        })()''')]
    for old,new in changes:
        assert data.count(old)==1
        data=data.replace(old,new)
    return data

observe = """
window.calls=[];
const native=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
    const promise=native.call(this);
    if(this===window.track){
        const call={ms:performance.now(),gesture:navigator.userActivation.hasBeenActive};
        calls.push(call);
        promise.then(()=>call.status='playing',error=>call.status=error.name);
    }
    return promise;
};
window.Audio=new Proxy(Audio,{construct(target,args){
    return window.track=Reflect.construct(target,args);
}});
window.addEventListener('klk-ready',()=>{
    window.state=()=>{
        const button=document.querySelector('#audio');
        return {ms:performance.now(),frame:klk.snapshot().frame,paused:track.paused,muted:track.muted,
            media:track.currentTime,pressed:button.getAttribute('aria-pressed'),title:button.title,
            gesture:navigator.userActivation.hasBeenActive};
    };
    window.initial=state();
    klk.play();
    setTimeout(()=>window.before=state(),750);
},{once:true});
"""
block = """
window.storageErrors=0;
for(const name of ['getItem','setItem']){
    Storage.prototype[name]=function(){
        storageErrors++;
        throw new DOMException('Storage blocked','SecurityError');
    }
}
"""

errors=[]
with TemporaryDirectory(dir='G:/') as folder, sync_playwright() as playwright:
    context=playwright.chromium.launch_persistent_context(Path(folder)/'profile',viewport=dict(width=1280,height=720),device_scale_factor=1,channel='chrome',headless=True,
        ignore_default_args=['--autoplay-policy=no-user-gesture-required'],
        args=['--enable-gpu','--mute-audio','--autoplay-policy=user-gesture-required'])
    trace=dict(browser=context.browser.version if context.browser else None,runs=[])
    for variant,data,blocked in [('original',source,False),('preference',candidate(source.decode()).encode(),False),
                                  ('blockedStorage',candidate(source.decode()).encode(),True)]:
        path=Path(folder,variant+'.html')
        path.write_bytes(data)
        page=context.new_page()
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.add_init_script((block if blocked else '')+observe)
        page.goto(path.as_uri())
        page.wait_for_timeout(3500)
        session=context.new_cdp_session(page)
        run=session.send('Runtime.evaluate',dict(expression='({initial,before,calls})',returnByValue=True,userGesture=False))['result']['value']
        assert not run['before']['gesture']
        print(variant,run['before'],run['calls'][:1],flush=True)
        def toggle():
            page.mouse.move(640,695)
            page.locator('#audio').click(timeout=5000)
            page.wait_for_timeout(350)
            return page.evaluate('state()')
        run['first']=toggle()
        if run['first']['muted']:
            run['second']=toggle()
        run['mute']=toggle()
        run['storageErrors']=page.evaluate('window.storageErrors || 0')
        run['calls']=page.evaluate('calls')
        page.reload()
        page.wait_for_timeout(3500)
        run['reload']=page.evaluate('before')
        run['reloadCalls']=page.evaluate('calls')
        run['unmute']=toggle()
        print(run['reload'],run['unmute'],flush=True)
        trace['runs'].append(dict(variant=variant,sha256=sha(data),**run))
        page.close()
        path.unlink()
    context.close()
    assert not errors, errors
    (here/'trace.json').write_text(json.dumps(trace, separators=(',',':')),encoding='utf8')

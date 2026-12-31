"""python FilmLab/retry/measure.py Senketsu-08.html"""
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
source = Path(sys.argv[1]).read_bytes()
sha = lambda data: hashlib.sha256(data).hexdigest()
assert sha(source) == "1dcc04f9bed8e75e80ca0a1df76c66815a4cb286ba605acf3e6d5826c6ef8fde"

def candidate(data):
    changes = [
        ('tn.muted){tn.pause();return}', 'tn.muted){pending=null;tn.pause();return}'),
        ('function gd(){if(tn){if(!O.playing', '''let denied=false, pending=null;
        function showSound(){
            const button=pe("audio");
            Cn(button,!tn.muted&&!denied);
            const label=(denied?"Retry":tn.muted?"Unmute":"Mute")+" effects";
            button.title=label+" (M)";
            button.setAttribute("aria-label",label);
        }
        function gd(){if(tn){if(denied||!O.playing'''),
        ('tn.paused&&tn.play().catch(()=>{})', '''tn.paused&&!pending&&(()=>{
            const attempt=pending=tn.play();
            attempt.catch(error=>{
            if(pending!==attempt)return;
            if(error.name==="NotAllowedError"&&!tn.muted&&tn.paused&&O.playing){
                denied=true;
                showSound();
            }
        }).finally(()=>{if(pending===attempt)pending=null});
        })()'''),
        ('tn.muted=!tn.muted,Cn(pe("audio"),!tn.muted),pe("audio").title=(tn.muted?"Unmute":"Mute")+" effects (M)"', '''(()=>{
            if(denied)denied=false;
            else{
                tn.muted=!tn.muted;
                try{localStorage.setItem("klk.effects.muted",String(tn.muted))}catch{}
            }
            showSound();
        })()'''),
        ('tn=new Audio(fd)', '''tn=new Audio(fd),(()=>{
            try{tn.muted=localStorage.getItem("klk.effects.muted")==="true"}catch{}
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
    if(window.race&&this===window.track&&calls.length===1){
        return promise.catch(error=>new Promise((resolve,reject)=>{
            window.release=()=>reject(error)
        }));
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
    if(window.race==='latePause')klk.pause();
    if(window.race==='lateMute')buttonClick();
    function buttonClick(){document.querySelector('#audio').click()}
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
with TemporaryDirectory(dir='G:/KLK-FilmLab') as folder, sync_playwright() as playwright:
    context=playwright.chromium.launch_persistent_context(Path(folder)/'profile',viewport=dict(width=1280,height=720),device_scale_factor=1,channel='chrome',headless=True,
        ignore_default_args=['--autoplay-policy=no-user-gesture-required'],
        args=['--enable-gpu','--mute-audio','--autoplay-policy=user-gesture-required'])
    trace=dict(browser=context.browser.version if context.browser else None,runs=[])
    for variant,data,blocked in [('original',source,False),('review',candidate(source.decode()).encode(),False),
                                  ('blockedStorage',candidate(source.decode()).encode(),True),('latePause',candidate(source.decode()).encode(),False),('lateMute',candidate(source.decode()).encode(),False)]:
        path=Path(folder,variant+'.html')
        path.write_bytes(data)
        page=context.new_page()
        page.on('pageerror',lambda error: errors.append(str(error)))
        race=variant.startswith('late')
        page.add_init_script((block if blocked else '')+('window.race='+json.dumps(variant)+';' if race else '')+observe)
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
        if race:
            assert run['calls'][0]['status']=='NotAllowedError'
            assert page.evaluate('typeof release')=='function'
            if variant=='latePause':
                page.keyboard.press('Space')
                page.wait_for_timeout(350)
                run['resumed']=page.evaluate('state()')
            page.evaluate('release()')
            page.wait_for_timeout(250)
            run['settled']=page.evaluate('state()')
            if variant=='lateMute':
                run['restored']=toggle()
            print(variant,run['settled'],flush=True)
            trace['runs'].append(dict(variant=variant,sha256=sha(data),**run))
            page.close()
            path.unlink()
            continue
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
    for run in trace['runs']:
        run['calls']=[call for call in run['calls'] if call['ms']<=run['before']['ms']]
        if 'reloadCalls' in run:
            run['reloadCalls']=len(run['reloadCalls'])
    (here/'trace.json').write_text(json.dumps(trace, separators=(',',':')),encoding='utf8')

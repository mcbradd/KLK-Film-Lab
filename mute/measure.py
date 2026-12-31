"""Run python FilmLab/mute/measure.py Senketsu-07.html with Playwright and Chrome."""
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


def patch(data):
    changes = [
        ('function fd(){if(Qt){if(!z.playing', 'let blocked=false;function fd(){if(Qt){if(blocked||document.hidden||!z.playing'),
        ('Qt.paused&&Qt.play().catch(()=>{})', '''Qt.paused&&Qt.play().catch(error=>{
            if(error.name==="AbortError"||Qt.muted||!Qt.paused)return;
            blocked=true;
            const button=Te("audio");
            Oi(button,false);
            button.title="Retry effects (M)";
            button.setAttribute("aria-label","Retry effects");
        })'''),
        ('Qt.muted=!Qt.muted,Oi', 'Qt.muted=blocked?false:!Qt.muted,blocked=false,Te("audio").setAttribute("aria-label","Sound effects"),Oi'),
    ]
    for old, new in changes:
        assert data.count(old) == 1
        data = data.replace(old, new)
    return data


inject = """
const native = HTMLMediaElement.prototype.play
window.events = []
window.mode = ''
HTMLMediaElement.prototype.play = function() {
    if (this !== window.track) return native.call(this)
    const failure = window.mode
    window.events.push({type:'play',failure,ms:performance.now(),media:this.currentTime})
    if (failure === 'AbortError') window.mode = ''
    return failure ? Promise.reject(new DOMException('Injected', failure)) : native.call(this)
}
const AudioElement = Audio
window.Audio = new Proxy(AudioElement, {
    construct(target,args) {
        const track = window.track = Reflect.construct(target,args)
        for(const type of ['playing','pause','seeking','error']) {
            track.addEventListener(type,()=>events.push({type,ms:performance.now(),media:track.currentTime}))
        }
        return track
    }
})
"""

capture = """() => {
    const button = document.querySelector('#audio')
    const rows = []
    const sample = (step) => {
        rows.push({step,ms:performance.now(),frame:klk.snapshot().frame,playing:klk.snapshot().playing,
            paused:track.paused,muted:track.muted,media:track.currentTime,
            pressed:button.getAttribute('aria-pressed'),title:button.title})
    }
    const wait = async (step,delay=400) => {
        await new Promise(resolve=>setTimeout(resolve,delay))
        sample(step)
    }
    window.capture = {sample,wait,rows}
    sample('initial')
    mode = 'NotAllowedError'
    klk.play()
}"""

errors = []
with TemporaryDirectory(dir=here) as folder, sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True, args=["--enable-gpu","--mute-audio"])
    trace = dict(browser=browser.version, runs=[])
    for variant, data in [('original',source),('retry',patch(source.decode()).encode())]:
        film = Path(folder, variant+'.html')
        film.write_bytes(data)
        page = browser.new_page(viewport=dict(width=1280,height=720), device_scale_factor=1)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(inject)
        page.goto(film.as_uri())
        page.evaluate("async()=>{await klk.ready; klk.resize(1280,720)}")
        page.wait_for_function('track.readyState >= 3')
        trace['gpu'] = page.evaluate("""()=>{const gl=document.querySelector('#film').getContext('webgl2')
            return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
        page.evaluate(capture)
        def wait(step, delay=400):
            page.evaluate("([step,delay])=>capture.wait(step,delay)", [step,delay])
        def toggle():
            page.locator('#audio').click()
        wait('blocked', 650)
        page.evaluate("mode = ''")
        wait('policyCleared')
        toggle()
        wait('click')
        if page.evaluate('track.muted'):
            toggle()
            wait('secondClick')
        toggle()
        page.evaluate("capture.sample('mute');klk.pause();klk.play()")
        wait('mutedResume')
        toggle()
        wait('unmute')
        page.evaluate("klk.pause();mode='AbortError';capture.sample('beforeAbort');klk.play()")
        wait('afterAbort')
        page.evaluate("klk.pause();capture.sample('end')")
        run = page.evaluate("()=>({rows:capture.rows,events})")
        toggle()
        assert page.evaluate('track.muted')
        page.reload()
        page.evaluate("async()=>{await klk.ready}")
        run['mutedAfterReload'] = page.evaluate('track.muted')
        trace['runs'].append(dict(variant=variant,sha256=sha(data),**run))
        print(variant,run['mutedAfterReload'],flush=True)
        page.close()
    browser.close()
    assert not errors, errors
    (here/'trace.json').write_text(json.dumps(trace, separators=(',',':')),encoding='utf8')

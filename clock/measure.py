"""Run python FilmLab/clock/measure.py Senketsu-06.html with Playwright and Chrome."""
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from patch import patch

here = Path(__file__).resolve().parent
source = Path(sys.argv[1]).read_bytes()
candidate = patch(source.decode()).encode()
sha = lambda data: hashlib.sha256(data).hexdigest()
errors = []

with TemporaryDirectory(dir=here) as folder, sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True,
                                         args=["--enable-gpu", "--mute-audio"])
    trace = dict(build=sha(source), candidate=sha(candidate), browser=browser.version, runs=[], checks=[])
    for variant, data in [('original', source), ('media', candidate)]:
        film = Path(folder, variant + '.html')
        film.write_bytes(data)
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("""
        const NativeAudio = Audio
        window.Audio = new Proxy(NativeAudio, {
            construct(target, args) {
                const track = Reflect.construct(target, args)
                window.track = track
                for (const type of ['seeking','seeked','playing','pause','waiting','stalled','error']) {
                    track.addEventListener(type, () => window.record?.(type))
                }
                return track
            }
        })
        const clock = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime')
        Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
            ...clock,
            set(value) {
                if (this === window.track) window.record?.('assign', value)
                clock.set.call(this, value)
            }
        })
        const request = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = callback => request(timestamp => {
            callback(timestamp)
            if (callback.name === 'aw') window.record?.('render', timestamp)
        })
        """)
        page.goto(film.as_uri())
        page.evaluate("async()=>{await klk.ready}")
        page.wait_for_function("track.readyState >= 3")
        gpu = page.evaluate("""()=>{
            const gl = document.querySelector('canvas').getContext('webgl2')
            return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
        }""")
        assert trace.setdefault("gpu", gpu) == gpu
        trace["duration"] = page.evaluate('track.duration')
        for repeat in range(2):
            for speed in [0.25, 0.5, 1, 1.5, 2]:
                for stalled in [False, True]:
                    run = page.evaluate("""async ({speed, stalled}) => {
                        const slider = document.querySelector('#seek')
                        const rate = document.querySelector('#speed')
                        const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
                        const move = frame => {
                            slider.value = frame
                            slider.dispatchEvent(new Event('input'))
                        }
                        const block = ms => {
                            record('block', ms)
                            const end = performance.now() + ms
                            while (performance.now() < end) {}
                        }
                        rate.value = [...rate.options].find(option => Number(option.value) === speed).value
                        rate.dispatchEvent(new Event('change'))
                        move(24)
                        klk.play()
                        await sleep(250)
                        if (track.playbackRate !== speed || klk.snapshot().speed !== speed)
                            throw new Error('Playback rate mismatch')
                        const events = []
                        const start = performance.now()
                        window.record = (type, value = null) => {
                            const scene = klk.snapshot()
                            events.push({type, value, ms: performance.now() - start,
                                frame: scene.frame, displayed: Number(slider.value),
                                media: track.currentTime, seeking: track.seeking, paused: track.paused,
                                rate: track.playbackRate, ready: track.readyState})
                        }
                        if (stalled) block(250)
                        await sleep(350)
                        slider.dispatchEvent(new PointerEvent('pointerdown'))
                        for (const frame of [48, 120, 80, 208, 180]) {
                            move(frame)
                            await sleep(30)
                        }
                        record('release')
                        window.dispatchEvent(new PointerEvent('pointerup'))
                        if (stalled) block(333)
                        await sleep(2000)
                        window.record = null
                        klk.pause()
                        await sleep(120)
                        return {speed, stalled, events}
                    }""", dict(speed=speed, stalled=stalled))
                    assert run["events"][-1]["frame"] > 180, run["events"][-1]
                    trace['runs'].append(dict(variant=variant, repeat=repeat+1, **run))
                    print(variant, repeat, speed, stalled, len(run["events"]), flush=True)
        trace['checks'].append(dict(variant=variant, **page.evaluate("""async () => {
            const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
            const frame = () => klk.snapshot().frame
            const move = value => {
                const slider = document.querySelector('#seek')
                slider.value = value
                slider.dispatchEvent(new Event('input'))
            }
            move(48)
            klk.play()
            await sleep(300)
            klk.pause()
            const paused = frame()
            await sleep(150)
            const held = frame() === paused && track.paused
            klk.play()
            await sleep(220)
            const resumed = frame() > paused
            move(120)
            await sleep(250)
            const jumped = frame() > 120 && frame() < 150 && track.currentTime > 5
            document.querySelector('#audio').click()
            const mutedStart = frame()
            await sleep(250)
            const muted = track.muted && track.paused && frame() > mutedStart
            document.querySelector('#audio').click()
            await sleep(250)
            const unmuted = !track.paused && !track.muted && frame() > mutedStart
            move(355)
            await sleep(700)
            const ended = frame() === 360 && !klk.snapshot().playing && track.paused
            klk.play()
            await sleep(300)
            const replay = frame() > 0 && frame() < 30 && !track.paused
            klk.pause()
            return {held,resumed,jumped,muted,unmuted,ended,replay}
        }""")))
        page.close()
    assert not errors, errors
    (here/'trace.json').write_text(json.dumps(trace, separators=(",", ":")), encoding='utf8')
    browser.close()


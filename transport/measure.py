"""Run with python FilmLab/transport/measure.py Senketsu-06.html."""
import hashlib
import json
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

film = Path(sys.argv[1]).resolve()
destination = Path(__file__).with_name("trace.json")
errors = []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True,
                                         args=["--enable-gpu", "--mute-audio"])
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
    runs = []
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
            runs.append(run)
            print(speed, stalled, len(run["events"]), flush=True)
    assert not errors, errors
    trace = dict(build=hashlib.sha256(film.read_bytes()).hexdigest(), browser=browser.version,
                 gpu=gpu, runs=runs)
    destination.write_text(json.dumps(trace, separators=(",", ":")), encoding="utf8")
    browser.close()

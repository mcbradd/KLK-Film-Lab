from pathlib import Path
import hashlib
import json
import sys
from playwright.sync_api import sync_playwright

film = Path(sys.argv[1]).resolve()
out = Path(__file__).with_name("result.json")
probe = """async moving => {
    const tick = () => new Promise(requestAnimationFrame)
    const rows = []
    klk.sample(0, {yaw:0, pitch:0, zoom:1, effects:true, look:'auto', fit:false})
    if (moving) document.querySelector('#turn').click()
    klk.play()
    do {
        const time = await tick()
        const s = klk.snapshot()
        if (document.hidden || s.width !== 1920 || s.height !== 1080 || s.turn !== moving)
            throw Error('Invalid capture state')
        rows.push([time, s.frame, s.yaw, ...s.camera.position])
        if (!s.playing) break
        if (time - rows[0][0] > 22000) throw Error('Playback timeout')
    } while (true)
    klk.reset()
    return rows
}"""
transport = """async () => {
    const tick = () => new Promise(requestAnimationFrame)
    const take = async () => {
        const time = await tick()
        const s = klk.snapshot()
        return [time, s.frame, s.yaw, Number(s.playing)]
    }
    klk.sample(110,{yaw:90})
    klk.play()
    const playing = await take()
    klk.pause()
    const paused = await take()
    const held = [paused]
    while (held.at(-1)[0] - paused[0] < 300) held.push(await take())
    const seek = document.querySelector('#seek')
    seek.value = 180
    seek.dispatchEvent(new Event('input'))
    const sought = await take()
    klk.play()
    const resumed = []
    while (!resumed.length || resumed.at(-1)[0] - sought[0] < 300) resumed.push(await take())
    klk.pause()
    return {playing,held,sought,resumed}
}"""
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--enable-gpu", "--mute-audio"])
    tab = browser.new_page(viewport=dict(width=1920, height=1080), device_scale_factor=1)
    errors = []
    tab.on("pageerror", lambda error: errors.append(str(error)))
    tab.goto(film.as_uri())
    tab.evaluate("async()=>{await klk.ready; klk.resize(1920,1080)}")
    gpu = tab.evaluate("""()=>{const gl=document.querySelector('#film').getContext('webgl2')
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
    print(gpu, flush=True)
    runs = []
    for moving in [False, True, True, False, False, True]:
        rows = tab.evaluate(probe, moving)
        print(moving, len(rows), rows[0][:3], rows[-1][:3], flush=True)
        runs.append(dict(moving=moving, rows=rows))
    controls = tab.evaluate(transport)
    browser.close()
    if errors:
        raise RuntimeError(errors)
    data = dict(build=hashlib.sha256(film.read_bytes()).hexdigest(), browser=browser.version,
                gpu=gpu, buffer=[1920,1080], columns=["ms","frame","yaw","x","y","z"],
                runs=runs, controls=controls)
    out.write_text(json.dumps(data, separators=(",", ":")))

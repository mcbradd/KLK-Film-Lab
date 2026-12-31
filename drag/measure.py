"""Run with Python Playwright, Pillow and the local r07 viewer path."""
from pathlib import Path
from io import BytesIO
import hashlib
import json
import sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

film = Path(sys.argv[1]).resolve()
out = Path(__file__).with_name("result.json")
observer = """() => {
    window.trace = {moves:[],rows:[]}
    const canvas = document.querySelector('#film')
    canvas.addEventListener('pointermove', e => {
        if (e.buttons) trace.moves.push([performance.now(), e.pointerType, e.isTrusted,
            e.clientX, e.clientY, canvas.hasPointerCapture(e.pointerId)])
    })
    function record() {
        const {frame, yaw, pitch, playing, look, camera} = klk.snapshot()
        trace.rows.push([performance.now(), frame, yaw, pitch, playing, look, ...camera.position])
        requestAnimationFrame(record)
    }
    requestAnimationFrame(record)

}"""

def sample(tab):
    return tab.evaluate("""async () => {
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
        const {frame,yaw,pitch,playing,look} = klk.snapshot()
        return {frame,yaw,pitch,playing,look}
    }""")

def looks(tab):
    images = {}
    states = []
    for name in ["Start", "Mid", "Final", "Auto"]:
        tab.locator(f'[data-look="{name if name != "Auto" else "auto"}"]').click()
        states.append(sample(tab))
        if name != "Auto":
            image = Image.open(BytesIO(tab.screenshot(clip=dict(x=320,y=120,width=640,height=480))))
            images[name] = image.convert("RGB")
    differences = {}
    for a,b in [("Start","Mid"),("Mid","Final"),("Start","Final")]:
        difference = ImageChops.difference(images[a], images[b])
        differences[a+" / "+b] = sum(max(pixel)>12 for pixel in difference.getdata())
    return dict(states=states, changedPixels=differences)

def drag(tab, session, touch):
    def send(action, x):
        if touch:
            points = [] if action == "End" else [dict(x=x, y=360)]
            session.send("Input.dispatchTouchEvent", dict(type="touch"+action, touchPoints=points))
        elif action == "Start":
            tab.mouse.move(x,360)
            tab.mouse.down()
        elif action == "Move":
            tab.mouse.move(x,360)
        else:
            tab.mouse.up()
    send("Start", 960)
    for x in range(940, 319, -20):
        send("Move",x)
        tab.wait_for_timeout(18)
    send("End",320)

def run(browser, touch, errors):
    tab = browser.new_page(viewport=dict(width=1280,height=720),device_scale_factor=1,has_touch=touch)
    tab.on("pageerror", lambda error: errors.append(str(error)))
    tab.goto(film.as_uri())
    tab.evaluate("async()=>{await klk.ready; klk.resize(1280,720)}")
    gpu = tab.evaluate("""()=>{const gl=document.querySelector('#film').getContext('webgl2')
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
    session = tab.context.new_cdp_session(tab)
    tab.locator("#seek").focus()
    tab.keyboard.press("Home")
    tab.keyboard.press("PageUp")
    tab.keyboard.press("PageUp")
    tab.keyboard.press("PageUp")
    tab.keyboard.press("PageUp")
    tab.keyboard.press("PageUp")
    print(sample(tab), flush=True)
    tab.evaluate(observer)
    angles = [looks(tab)]
    passes = []
    for _ in range(2):
        before = sample(tab)
        drag(tab,session,touch)
        after = sample(tab)
        passes.append(dict(before=before,after=after,**tab.evaluate("""()=>{
            const data = trace
            window.trace = {moves:[],rows:[]}
            return data
        }""")))
        angles.append(looks(tab))
    drag(tab,session,touch)
    held = sample(tab)
    tab.locator("#seek").press("PageUp")
    sought = sample(tab)
    tab.locator("#play").click()
    tab.wait_for_timeout(350)
    resumed = sample(tab)
    tab.locator("#play").click()
    tab.close()
    return dict(input="touch" if touch else "mouse", gpu=gpu, passes=passes, angles=angles,
                held=held, sought=sought, resumed=resumed)

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome",headless=True,args=["--enable-gpu","--mute-audio"])
    errors = []
    runs = [run(browser,touch,errors) for touch in [False,True]]
    data = dict(build=hashlib.sha256(film.read_bytes()).hexdigest(), browser=browser.version,
                viewport=[1280,720],runs=runs,errors=errors)
    browser.close()
    if errors:
        raise RuntimeError(errors)
    out.write_text(json.dumps(data,separators=(",",":")))

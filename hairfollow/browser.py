"""Verify the local display with Chromium and compare the browser and Node traces."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import tempfile
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
expected = json.loads((root / "result.json").read_text(encoding="utf-8"))

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def validate(page, target):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda req: errors.append(req.url))
    page.goto(target)
    page.locator("#chain[data-gap]").wait_for()
    page.locator("#contact").click()
    assert float(page.locator("#raw").get_attribute("data-gap")) == expected["trials"]["raw"]["minGapMm"]
    assert float(page.locator("#tip").get_attribute("data-gap")) < 0
    assert float(page.locator("#chain").get_attribute("data-gap")) >= 1
    page.locator("#sharp").click()
    assert page.locator("#time").input_value() == "9.5"
    page.locator("#time").press("ArrowLeft")
    assert page.locator("#time").input_value() == "9.4375"
    page.locator("#time").press("Home")
    start_pixels = page.locator("#chain").evaluate("el => el.toDataURL()")
    page.locator("#play").click()
    page.wait_for_function("Number(document.querySelector('#time').value) > 4")
    page.locator("#play").click()
    at_pause = page.locator("#time").input_value()
    page.wait_for_timeout(160)
    assert page.locator("#time").input_value() == at_pause
    page.locator("#play").click()
    page.wait_for_function("document.querySelector('#time').value === '48'", timeout=5000)
    assert page.locator("#play").inner_text() == "Play"
    assert page.locator("#chain").evaluate("el => el.toDataURL()") == start_pixels
    page.locator("#time").press("Home")
    page.locator("#sharp").click()
    for width in [1024, 320]:
        page.set_viewport_size({"width": width, "height": 810})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator("#chain").evaluate("el => el.width > 0 && el.height > 0")
    assert not errors, errors
    return page.evaluate("""async () => {
      const {run} = await import('./test.mjs')
      const {solve} = await import('./solver.mjs')
      const results = run()
      const values = []
      let sum = 0
      for (let batch = 0; batch < 25; batch++) {
        const start = performance.now()
        for (let pass = 0; pass < 12; pass++) {
          for (let i = 0; i <= 768; i++) sum += solve(i / 16, 'chain').gap
        }
        if (batch >= 4) values.push((performance.now() - start) * 1000 / (12 * 769))
      }
      values.sort((a,b) => a-b)
      return {results, timing: {medianUsPerPose: values[10], p95UsPerPose: values[19],
        batches: values.length, posesPerBatch: 12 * 769, checksum: sum}}
    }""")

with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw, tempfile.TemporaryDirectory(dir=root, ignore_cleanup_errors=True) as temp:
        browser = pw.chromium.launch_persistent_context(
            temp, channel="chrome", headless=True, viewport={"width": 1024, "height": 810},
            args=["--disable-gpu", "--disable-webgl", "--disable-gpu-compositing"])
        try:
            target = sys.argv[1].rstrip("/") + "/hairfollow/" if len(sys.argv) > 1 else f"http://127.0.0.1:{server.server_port}/index.html"
            observations = validate(browser.pages[0], target)
            assert observations["results"] == expected
            evidence = {"chrome": browser.browser.version, "matchesNode": True,
                        "controls": ["pause", "resume", "reverse", "fast lift", "deepest contact"],
                        "viewports": [1024, 320], "timing": observations["timing"]}
            if len(sys.argv) > 1:
                recorded = json.loads((root / "browser.json").read_text(encoding="utf8"))
                assert evidence["timing"]["checksum"] == recorded["timing"]["checksum"]
            else:
                (root / "browser.json").write_text(json.dumps(evidence, indent=2) + "\n")
            print(json.dumps(evidence))
        finally:
            browser.close()
    server.shutdown()

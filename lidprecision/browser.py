import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
EXPECTED = json.loads((ROOT / "result.json").read_text(encoding="utf8"))


def verify(page, target):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda request: errors.append(request.url))
    assert page.goto(target).ok
    page.locator("#rows tr").first.wait_for()
    assert page.evaluate("async () => (await import('./test.mjs')).run()") == EXPECTED
    slider = page.locator("#pose")
    slider.press("Home")
    for row in EXPECTED["trace"]:
        assert slider.input_value() == str(row["frame"])
        assert page.locator("#rows tr").first.locator("td").all_text_contents() == [
            str(row["coarse"]), str(row["corrected"])
        ]
        assert page.locator("#rows tr").nth(1).locator("td").all_text_contents() == [
            page.locator("#base").get_attribute("data-collapsed"),
            page.locator("#fine").get_attribute("data-collapsed")
        ]
        assert page.locator("#fine").get_attribute("data-collapsed") == "0"
        slider.press("ArrowRight")
    for width, height in [(320,568),(390,844),(844,390),(1280,720)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.locator("#plot").click(position={"x":50,"y":80})
    assert int(slider.input_value()) < 10
    assert not errors, errors


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0), partial(SimpleHTTPRequestHandler, directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        target = sys.argv[1].rstrip("/") + "/lidprecision/" if len(sys.argv)>1 else f"http://127.0.0.1:{server.server_port}/"
        with sync_playwright() as api:
            browser = api.chromium.launch(channel="chrome", headless=True, args=["--disable-gpu"])
            try:
                verify(browser.new_page(), target)
                print("64 poses and four viewport widths passed")
            finally:
                browser.close()
        server.shutdown()

import json
from pathlib import Path
from playwright.sync_api import sync_playwright

folder = Path(__file__).resolve().parent
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", args=["--enable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((folder / "index.html").as_uri())
    page.wait_for_function("document.querySelector('canvas').width === 1280")
    page.mouse.move(650, 450)
    page.mouse.down()
    page.mouse.move(800, 490, steps=8)
    page.mouse.up()
    assert page.evaluate("yaw > -1.3 && pitch > .1")
    page.click("#twelve")
    assert page.evaluate("sides === 12 && yaw > -1.3")
    page.click("#reset")
    assert page.evaluate("yaw === -2.5 && pitch === -.12")
    page.click("#eight")
    assert page.evaluate("sides === 8")
    data = page.evaluate("""async () => {
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const renderer = gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
      const width = canvas.width, height = canvas.height
      const frame = () => new Promise(requestAnimationFrame)
      function pixels(core,tubes) {
        render(core,tubes)
        const image = new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,image)
        return image
      }
      const passes = []
      for (const value of [8,12,12,8]) {
        select(value)
        yaw=0
        pitch=.24
        const full = pixels(true,true), alone = pixels(false,true), solid = pixels(true,false)
        let hidden=0, visible=0
        for(let i=0;i<full.length;i+=4) {
          if(Math.max(...alone.subarray(i,i+3))<150) continue
          if(full[i]===solid[i] && full[i+1]===solid[i+1] && full[i+2]===solid[i+2]) hidden++
          if(Math.max(...full.subarray(i,i+3))>=150) visible++
        }
        const queries = [], times = []
        for (let i=-30;i<=120;i++) {
          times.push(await frame())
          yaw=i*Math.PI/60
          if(i===120) break
          const query = gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
          render()
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          queries.push(query)
        }
        const deadline=performance.now()+5000
        while (!queries.every(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))) {
          if(performance.now()>deadline) throw Error('GPU query timeout')
          await frame()
        }
        if(gl.getParameter(ext.GPU_DISJOINT_EXT)||gl.getError()) throw Error('Invalid GPU samples')
        const rows = queries.slice(30).map((q,i)=>[times[i+31]-times[i+30],gl.getQueryParameter(q,gl.QUERY_RESULT)])
        queries.forEach(q=>gl.deleteQuery(q))
        passes.push({sides:value,hidden,visible,rows})
      }
      return {renderer,width,height,antialias:gl.getContextAttributes().antialias,passes}
    }""")
    assert not errors, errors
    data["chrome"] = browser.version
    browser.close()
(folder / "result.json").write_text(json.dumps(data, separators=(",", ":"))+"\n")
print(data["renderer"],data["width"],data["height"],[(p["hidden"],p["visible"],p["rows"][:2]) for p in data["passes"]])

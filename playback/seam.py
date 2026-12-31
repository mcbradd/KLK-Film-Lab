from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
import io,numpy as np,base64,json
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',args=['--enable-gpu'])
 tab=b.new_page(viewport=dict(width=1280,height=720))
 tab.goto(Path('Senketsu-06.html').resolve().as_uri())
 tab.evaluate('async()=>{await klk.ready}')
 def cap(f,y):
  a=tab.evaluate('([f,y])=>klk.capture(f,{yaw:y})',[f,y])
  return np.asarray(Image.open(io.BytesIO(base64.b64decode(a.split(',')[1])))).astype(int)
 out=[]
 for f in [0,100,101,154,155,180,297,298,360]:
  a,c,d,e,h,i=[cap(f,y) for y in [0,0,90,180,270,360]]
  def stats(m):
   z=np.abs(m-i)
   return [int((z.max(2)>0).sum()),int(z.max()),round(float(z.mean()),6)]
  out.append([f,stats(a),stats(c)])
 print(out)
 Path('FilmLab/playback/seam.json').write_text(json.dumps(out))
 b.close()

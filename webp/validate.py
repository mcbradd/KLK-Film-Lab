"""A/B the standalone viewer. Usage: python validate.py Senketsu-06.html"""
import base64,hashlib,io,json,struct,sys,tempfile,time
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from pack import repack
film=Path(sys.argv[1]).resolve()
html=film.read_bytes()
assert hashlib.sha256(html).hexdigest()=='a64607ad457fe4eada6966e177760885f6cc85e5c562a52e72448b29168154e6'
a=html.index(b'data-resource="film">')+len(b'data-resource="film">')
z=html.index(b'</script>',a)
new=html[:a]+base64.b64encode(repack(base64.b64decode(html[a:z])))+html[z:]
result=dict(original=len(html),candidate=len(new),runs=[],errors=[])
with tempfile.TemporaryDirectory() as temp,sync_playwright() as p:
 alt=Path(temp)/'candidate.html'
 alt.write_bytes(new)
 browser=p.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio'])
 result['browser']=browser.version
 reference={}
 for path in [film,alt,alt,film,film,alt]:
  tab=browser.new_page(viewport=dict(width=1280,height=720))
  tab.on('pageerror',lambda e:result['errors'].append(str(e)))
  start=time.perf_counter()
  tab.goto(path.as_uri())
  tab.evaluate('async()=>{await klk.ready}')
  row=dict(webp=path==alt,loadMs=round((time.perf_counter()-start)*1000),views=[])
  for f,y in [(0,0),(42,180),(101,0),(180,90),(297,270),(298,0),(360,180)]:
   encoded=tab.evaluate('([f,y])=>klk.capture(f,{yaw:y})',[f,y])
   pixels=np.asarray(Image.open(io.BytesIO(base64.b64decode(encoded.split(',')[1])))).astype(np.int16)
   delta=np.abs(pixels-reference.setdefault((f,y),pixels))
   row['views'].append([f,y,int(delta.max()),int((delta.max(2)>0).sum())])
  result['runs'].append(row)
  print(row,flush=True)
  tab.close()
 browser.close()
Path(__file__).with_name('result.json').write_text(json.dumps(result,indent=2))

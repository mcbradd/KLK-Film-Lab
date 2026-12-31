from pathlib import Path
import os,sys,base64,json,uuid,hashlib,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
actor=Path(sys.argv[2]).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
assert sha(actor)=='5629a6681683eb37fd8432dde60a5a6c22a31b70e0c08e4e99e8214f20fc6eed'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
m=re.search(b'data-resource="film">([^<]+)',raw)
assert sha(base64.b64decode(m[1]))=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
original=work/'original.html'
original.write_bytes(raw)
test=work/'candidate.html'
test.write_bytes(raw[:m.start(1)]+base64.b64encode(actor)+raw[m.end(1):])
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  frames=[27,27.375,28,28.625,29,102]
  rows=[]
  for name,url in [('original',original),('candidate',test)]:
   page.goto(url.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   for frame in frames:
    for view in ['directed','front','oblique']:
     for rep in [0,1]:
      data=page.evaluate("""([f,v])=>{
       const settings={portrait:v!=='directed',yaw:v==='oblique'?30:0,pitch:0,zoom:v==='directed'?1:2.1}
       const raw=klk.capture(f,settings)
       const s=klk.snapshot()
       return {raw,frame:s.frame,width:s.width,height:s.height}
      }""",[frame,view])
      assert data['frame']==frame and data['width']==1920 and data['height']==1080
      assert not errors,errors
      (work/f'{frame}-{view}-{name}-{rep}.png').write_bytes(base64.b64decode(data['raw'].split(',')[1]))
     if name=='original':rows.append([frame,view])
    print(name,frame,flush=True)
  (work/'state.json').write_text(json.dumps(dict(build=sha(raw),actor=sha(actor),chrome=ctx.browser.version,rows=rows)))
 finally:ctx.close()

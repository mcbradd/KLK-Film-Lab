from pathlib import Path
import os,sys,base64,hashlib,uuid,json
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest()=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
assert raw.count(b'4.51*Y*oe')==1
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  for name,blob in [('original',raw),('lit',raw.replace(b'4.51*Y*oe',b'4.51*Y'))]:
   target=work/f'{name}.html'
   target.write_bytes(blob)
   page.goto(target.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   for frame in [298,310,312,319]:
    for yaw in range(0,360,45):
     for rep in range(2 if frame in [310,312] and yaw in [0,180] else 1):
      result=page.evaluate('''([frame,yaw])=>{
        const data=klk.capture(frame,{yaw,pitch:0,zoom:1})
        const s=klk.snapshot()
        return {data,frame:s.frame,camera:s.camera,width:s.width,height:s.height}
      }''',[frame,yaw])
      assert result['width']==1920 and result['height']==1080 and result['frame']==frame
      assert not errors,errors
      (work/f'{frame}-{yaw}-{name}-{rep}.png').write_bytes(base64.b64decode(result.pop('data').split(',')[1]))
      (work/f'{frame}-{yaw}-{name}-{rep}.json').write_text(json.dumps(result))
    print(name,frame,flush=True)
 finally:ctx.close()

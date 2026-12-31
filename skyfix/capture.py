"""Private image pairs testing only the Gaze insert geometry."""
from pathlib import Path
import os,sys,json,uuid,base64,hashlib
root=Path.cwd()
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
digest=hashlib.sha256(raw).hexdigest()
assert digest=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)

hook=r'''
function starProbe(){
 if(window.skyTrial)return
 const sky=dx.getObjectByName('Rift | fixed stars')
 const m=sky.material
 const original=m.vertexShader
 const needle='gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);'
 if(original.split(needle).length!==2)throw Error('No star projection')
 const patched=original.replace(needle,'gl_Position=projectionMatrix*viewMatrix*vec4(p+step(.5,star.w)*(cameraPosition-skyAnchor),1.);').replace('void main(){','uniform vec3 skyAnchor;void main(){')
 m.uniforms.skyAnchor={value:new Rp.Vector3(.041203,1.007916,2.480664)}
 window.skyTrial=flag=>{m.vertexShader=flag?patched:original;m.needsUpdate=true}
}
'''
anchor=b'function Rc(){'
raw=raw.replace(anchor,hook.encode()+anchor)
raw=raw.replace(b'ja.afterCamera?.(s,',b'starProbe();ja.afterCamera?.(s,')
dest=work/'test.html'
dest.write_bytes(raw)
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1280,'height':720},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
  page.goto(dest.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  page.evaluate('klk.resize(1280,720)')
  rows=[]
  for frame in [36,42,54]:
   for view in ['directed','rear']:
    for label,active in [('base',False),('trial',True),('repeat',False)]:
     data=page.evaluate('''([f,v,flag])=>{
       skyTrial(flag)
       const raw=klk.capture(f,{fit:v==='rear',yaw:v==='rear'?180:0,pitch:0,zoom:1})
       const s=klk.snapshot()
       return {raw,frame:s.frame,width:s.width,height:s.height}
     }''',[frame,view,active])
     assert not errors,errors
     assert data['width']==1280 and data['height']==720
     path=work/f'{frame}-{view}-{label}.png'
     path.write_bytes(base64.b64decode(data['raw'].split(',')[1]))
    rows.append([frame,view])
   print(frame,'done',flush=True)
  (work/'state.json').write_text(json.dumps(dict(build=digest,chrome=ctx.browser.version,rows=rows)))
 finally:ctx.close()

from pathlib import Path
import os,sys,base64,json,uuid,hashlib,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
base=Path(sys.argv[2]).read_bytes()
actor=Path(sys.argv[3]).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
assert sha(actor)=='472602a759675e593abfc3d95816ce1037076dec7a3c2d8e3b6ef1d54a68ef39'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
m=re.search(b'data-resource="film">([^<]+)',raw)
assert sha(base64.b64decode(m[1]))=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
hook=b'''
function chinProbe(){
 const skin=dx.getObjectByName('Shared_|_Tripo_portrait')
 const head=skin.skeleton.bones.findIndex(b=>b.name.endsWith('Head'))
 const pose=skin.skeleton.bones[head].matrixWorld.clone().multiply(skin.skeleton.boneInverses[head])
 const v=new Rp.Vector3(-.006,1.445,.059).applyMatrix4(pose)
 if(window.angle){
   const [yaw,elevation]=window.angle
   const a=yaw*Math.PI/180,e=elevation*Math.PI/180
   const target=new Rp.Vector3(-.006,1.448,.01).applyMatrix4(pose)
   const offset=new Rp.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).transformDirection(pose)
   Rt.position.copy(target).addScaledVector(offset,.73)
   Rt.up.set(0,1,0).transformDirection(pose)
   Rt.lookAt(target)
   Rt.updateMatrixWorld()
 }
 window.chinPoint=v.project(Rt).toArray()
}
'''
anchor=b'function Rc(){'
assert raw.count(anchor)==1
raw=raw.replace(anchor,hook+anchor).replace(b'ja.afterCamera?.(s,',b'chinProbe();ja.afterCamera?.(s,')
m=re.search(b'data-resource="film">([^<]+)',raw)
original=work/'original.html'
assert sha(base)=='0d3279959ef34f18cb5894f01834e114f019bcbacaddf20872a5ae50c122500b'
original.write_bytes(raw[:m.start(1)]+base64.b64encode(base)+raw[m.end(1):])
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
  frames=[49,285,289]
  rows=[]
  for name,url in [('original',original),('candidate',test)]:
   page.goto(url.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   for frame in frames:
    for view in ['directed','left','right','low']:
     for rep in ([0,1] if frame==285 else [0]):
      data=page.evaluate("""([f,v])=>{
       window.angle=({left:[-75,-10],right:[75,-10],low:[0,-25]})[v]??null
       const settings={portrait:v!=='directed',yaw:0,pitch:0,zoom:v==='directed'?1:2.5}
       const raw=klk.capture(f,settings)
       const s=klk.snapshot()
       return {raw,frame:s.frame,width:s.width,height:s.height,chin:window.chinPoint}
      }""",[frame,view])
      assert data['frame']==frame and data['width']==1920 and data['height']==1080
      assert not errors,errors
      (work/f'{frame}-{view}-{name}-{rep}.png').write_bytes(base64.b64decode(data['raw'].split(',')[1]))
     if name=='original':rows.append([frame,view,data['chin']])
    print(name,frame,flush=True)
  (work/'state.json').write_text(json.dumps(dict(build=sha(raw),actor=sha(actor),base=sha(base),chrome=ctx.browser.version,rows=rows)))
 finally:ctx.close()

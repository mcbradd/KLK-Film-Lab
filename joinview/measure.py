from pathlib import Path
import os,sys,base64,json,uuid,hashlib,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
base=Path(sys.argv[1]).read_bytes()
actor=Path(sys.argv[2]).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(base)=='f70b427e400cacadfae3cdbfd029f5195bf6dc9b1d3f5ea856fe74955273955e'
assert sha(actor)=='21614ce92d12fd81ad60258d9a6abae2632fe9782b000b40de7455d3afe9328a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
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
def prepare(raw):
    anchor=b'function Rc(){'
    assert raw.count(anchor)==1 and raw.count(b'ja.afterCamera?.(s,')==1
    return raw.replace(anchor,hook+anchor).replace(b'ja.afterCamera?.(s,',b'chinProbe();ja.afterCamera?.(s,')
original=work/'original.html'
original.write_bytes(prepare(base))
test=work/'candidate.html'
test.write_bytes(prepare(actor))
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  frames=[285,289]
  rows=[]
  for name,url in [('original',original),('candidate',test)]:
   page.goto(url.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   for frame in frames:
    for view in ['directed','low']:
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
  (work/'state.json').write_text(json.dumps(dict(build=sha(base),candidate=sha(actor),chrome=ctx.browser.version,rows=rows)))
 finally:ctx.close()

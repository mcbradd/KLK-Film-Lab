from pathlib import Path
import os,sys,base64,json,uuid,hashlib,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
actor=Path(sys.argv[2]).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
assert sha(actor)=='95f26f0fe01cf46780fde4e0e98dfa5b25eabdf9cc291ef83e0b64af81166b00'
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
 window.camProbe={fov:Rt.fov,zoom:Rt.zoom,ui:O.zoom,position:Rt.position.toArray(),shadow:rn.shadowMap.enabled}
 if(window.shadowMode!==undefined)rn.shadowMap.enabled=window.shadowMode
}
'''
anchor=b'function Rc(){'
assert raw.count(anchor)==1
raw=raw.replace(anchor,hook+anchor).replace(b'ja.afterCamera?.(s,',b'chinProbe();ja.afterCamera?.(s,')
m=re.search(b'data-resource="film">([^<]+)',raw)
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
  frames=[49,145,268,285,289]
  rows=[]
  for name,url in [('original',original),('candidate',test)]:
   page.goto(url.as_uri())
   page.evaluate('klk.ready.then(()=>true)')

   for shadow in [True,False]:
    for frame,view in [(268,'right'),(285,'low'),(289,'low')]:
     data=page.evaluate('''([f,v,shadow])=>{
       window.angle=({right:[75,-10],low:[0,-25]})[v]
       window.shadowMode=shadow
       const raw=klk.capture(f,{portrait:true,yaw:0,pitch:0,zoom:2.5})
       return {raw,cam:window.camProbe}
     }''',[frame,view,shadow])
     assert not errors,errors
     stem=f'{frame}-{view}-{name}-{int(shadow)}'
     (work/f'{stem}.png').write_bytes(base64.b64decode(data['raw'].split(',')[1]))
     rows.append([stem,data['cam']])
     print(stem,data['cam'],flush=True)
  (work/'probe.json').write_text(json.dumps(rows))
 finally:ctx.close()

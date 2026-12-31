from pathlib import Path
import os,sys,base64,json,uuid,hashlib,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
actor=Path(sys.argv[2]).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
assert sha(actor)=='aeedbb391787f002ce478951c2acfb9e0a86dd13cbcfb524e299305dbb6b1026'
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
 const m=skin.material
 if(!window.originalMaps)window.originalMaps={color:m.map,normal:m.normalScale.clone()}
 const ctl=window.control??[true,true,true]
 const map=ctl[0]?window.originalMaps.color:null
 if(m.map!==map){m.map=map;m.needsUpdate=true}
 if(ctl[1])m.normalScale.copy(window.originalMaps.normal)
 else m.normalScale.set(0,0)
 rn.shadowMap.enabled=ctl[2]
 window.info={color:!!m.map,normal:!!m.normalMap,normalScale:m.normalScale.toArray(),vertexColors:m.vertexColors,shadow:rn.shadowMap.enabled}

}
'''
anchor=b'function Rc(){'
assert raw.count(anchor)==1
raw=raw.replace(anchor,hook+anchor).replace(b'ja.afterCamera?.(s,',b'chinProbe();ja.afterCamera?.(s,')
m=re.search(b'data-resource="film">([^<]+)',raw)

assets={'base':actor,'normals':Path(sys.argv[3]).read_bytes(),'seams':Path(sys.argv[4]).read_bytes()}
assert sha(assets['normals'])=='2fe1d2323ec69a03599126e15f29e89f8706b545720fcaef1780c6c0cdceefe3'
assert sha(assets['seams'])=='0d3279959ef34f18cb5894f01834e114f019bcbacaddf20872a5ae50c122500b'
files={}
for name,blob in assets.items():
    path=work/f'{name}.html'
    path.write_bytes(raw[:m.start(1)]+base64.b64encode(blob)+raw[m.end(1):])
    files[name]=path
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  rows=[]
  for name,url in files.items():
   page.goto(url.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   for control in ['111','110','101','100','011','010','001','000']:
    data=page.evaluate('''control=>{
      window.angle=[0,-25]
      window.control=control.split('').map(x=>x==='1')
      const raw=klk.capture(285,{portrait:true,yaw:0,pitch:0,zoom:2.5})
      return {raw,info:window.info,point:window.chinPoint}
    }''',control)
    assert not errors,errors
    info=data['info']
    assert info['normal'] and info['shadow']==(control[2]=='1') and info['color']==(control[0]=='1')
    (work/f'{name}-{control}.png').write_bytes(base64.b64decode(data.pop('raw').split(',')[1]))
    rows.append(dict(name=name,control=control,**data))
   print(name,rows[-8],flush=True)
  (work/'state.json').write_text(json.dumps(rows,indent=2))
 finally:ctx.close()

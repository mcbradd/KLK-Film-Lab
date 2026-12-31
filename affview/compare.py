"""Private comparison of r09 held poses. Requires local viewer, candidate and Chrome."""
from pathlib import Path
import os,sys,hashlib,json,base64,uuid
import numpy as np
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
viewer=Path(sys.argv[1]).resolve()
raw=viewer.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
field={name:np.load(Path(sys.argv[2])/f'{name}.npy').reshape(12).tolist() for name in ['protected','revised']}
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
hook="""
const field=FIELD
const ids=[5745,5747,6016,6026,6027,6028,6029]
function arcPose(frame,info){
 const n=dx.getObjectByName('Final_|_Tripo_1')
 const attr=n.geometry.attributes.position
 const vec=()=>new Rp.Vector3()
 if(!window.arcState)window.arcState=ids.map(i=>vec().fromBufferAttribute(attr,i))
 const rest=window.arcState
 ids.forEach((i,j)=>attr.setXYZ(i,...rest[j].toArray()))
 const world0=ids.map(i=>n.getVertexPosition(i,vec()).applyMatrix4(n.matrixWorld))
 const pose=field[window.arcEnabled]
 let weight=1-Math.max(0,Math.min(1,(frame-298)/2))
 weight=weight*weight*(3-2*weight)
 if(!pose||info.costume!=='Final')weight=0
 let error=0,maxMM=0
 const local=[],target=[]
 const pivot=world0[ids.indexOf(6028)]
 const linear=new Rp.Matrix3().set(...(pose?.slice(0,9)??Array(9).fill(0)))
 const translation=vec().fromArray(pose?.slice(9)??[0,0,0]).multiplyScalar(.001)
 ids.forEach((i,j)=>{
   const offset=world0[j].clone().sub(pivot).applyMatrix3(linear).add(translation).multiplyScalar(weight)
   target.push(world0[j].clone().add(offset))
   const skin=v=>n.applyBoneTransform(i,v).applyMatrix4(n.matrixWorld)
   const zero=skin(vec())
   const col=[vec().set(1,0,0),vec().set(0,1,0),vec().set(0,0,1)].map(v=>skin(v).sub(zero))
   const matrix=new Rp.Matrix3().set(col[0].x,col[1].x,col[2].x,col[0].y,col[1].y,col[2].y,col[0].z,col[1].z,col[2].z)
   if(Math.abs(matrix.determinant())<1e-6)throw Error('Singular skin map')
   const value=rest[j].clone().add(offset.applyMatrix3(matrix.invert()))
   attr.setXYZ(i,...value.toArray())
   local.push(vec().fromBufferAttribute(attr,i).toArray())
 })
 attr.needsUpdate=true
 const world=ids.map(i=>n.getVertexPosition(i,vec()).applyMatrix4(n.matrixWorld))
 world.forEach((v,j)=>{
   error=Math.max(error,v.distanceTo(target[j])*1000)
   maxMM=Math.max(maxMM,v.distanceTo(world0[j])*1000)
 })
 window.arcScan=(name)=>{
   window.arcEnabled=name
   window.arcTight=false
   let maximum=0,maxError=0
   const rows=[]
   for(let i=0;i<=512;i++){
     const f=298+i/256
     const result=ja.sample(f)
     arcPose(f,result.info)
     const {maxMM,error}=window.arcRead
     maximum=Math.max(maximum,maxMM)
     maxError=Math.max(maxError,error)
     rows.push([f,maxMM,error])
   }
   return {maximum,maxError,rows}
 }
 const joint=n.skeleton.bones.find(b=>b.name.endsWith('LeftForeArm')).getWorldPosition(vec())
 if(window.arcTight){
   const dir=Rt.position.clone().sub(joint).normalize()
   Rt.position.copy(joint).addScaledVector(dir,.45)
   Rt.lookAt(joint)
   Rt.fov=22
   Rt.updateProjectionMatrix()
   Rt.updateMatrixWorld()
 }
 const projected=world.map(x=>x.clone().project(Rt).toArray())
 window.arcRead={frame,look:info.costume,weight,error,maxMM,local,world:world.map(v=>v.toArray()),projected,
   joint:joint.toArray(),camera:Rt.position.toArray(),width:zt.width,height:zt.height}
}
"""
hook=hook.replace('FIELD',json.dumps(field))
anchor=b'function Rc(){'
assert raw.count(anchor)==1
raw=raw.replace(anchor,hook.encode()+anchor)
anchor=b'ja.afterCamera?.(s,'
assert raw.count(anchor)==1
raw=raw.replace(anchor,b'arcPose(s,t.info);'+anchor)
dest=work/'test.html'
dest.write_bytes(raw)
with sync_playwright() as p:
 profile=work/'profile'
 ctx=p.chromium.launch_persistent_context(str(profile),channel='chrome',headless=True,
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(dest.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  assert not errors,errors
  rows=[]
  for view in ['directed','tight']:
   for frame in [298,298.5,299,300]:
    for candidate in ['base','protected','revised','base']:
     data=page.evaluate("""([frame,candidate,tight])=>{
       window.arcEnabled=candidate
       window.arcTight=tight
       const raw=klk.capture(frame)
       return {capture:raw,state:window.arcRead}
     }""",[frame,candidate,view=='tight'])
     assert not errors,errors
     state=data['state']
     assert state['width']==1920 and state['height']==1080
     suffix=candidate
     path=work/f'{view}-{frame}-{suffix}.png'
     pixels=base64.b64decode(data['capture'].split(',')[1])
     if path.exists():path.with_name(path.stem+'-repeat.png').write_bytes(pixels)
     else:path.write_bytes(pixels)
     rows.append(dict(view=view,candidate=candidate,**state))
     print(view,frame,candidate,state['weight'],state['error'],flush=True)
  scrub={}
  scans={}
  for name,limit in [('protected',2.8),('revised',2.45)]:
   scrub[name]=[]
   for f in [299.5,298,299,297.999,300.125,298.5,298,301,290,299.999,298]:
    result=page.evaluate('''([frame,name])=>{window.arcEnabled=name;window.arcTight=false;klk.sample(frame);return arcRead}''',[f,name])
    weight=min(max((300-f)/2,0),1)
    expected=weight*weight*(3-2*weight) if f>=298 else 0
    assert abs(expected-result['weight'])<1e-10 and result['error']<.0002
    scrub[name].append(result)
   assert scrub[name][1]['local']==scrub[name][6]['local']==scrub[name][-1]['local']
   scan=page.evaluate('name=>window.arcScan(name)',name)
   print(name,scan['maximum'],scan['maxError'],flush=True)
   assert scan['maximum']<=limit+.0002 and scan['maxError']<.0002
   scans[name]=scan
  assert not errors,errors
  (work/'state.json').write_text(json.dumps(dict(rows=rows,scrub=scrub,scans=scans,chrome=ctx.browser.version),indent=2))
 finally:ctx.close()

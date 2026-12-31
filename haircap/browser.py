from pathlib import Path
import os,sys,base64,json,uuid,hashlib,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest()=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
sha=lambda b:hashlib.sha256(b).hexdigest()
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
hook=b'''
function hairProbe(){
 const mesh=dx.getObjectByName('Shared_|_Tripo_portrait')
 const strands=dx.getObjectByName('Shared_|_Strands')
 strands.visible=window.withStrands!==false
 const h=mesh.skeleton.bones.findIndex(b=>b.name.endsWith('Head'))
 const pose=mesh.skeleton.bones[h].matrixWorld.clone().multiply(mesh.skeleton.boneInverses[h])
 if(window.angle){
   const [yaw,pitch]=window.angle
   const a=yaw*Math.PI/180,e=pitch*Math.PI/180
   const target=new Rp.Vector3(-.008,1.556,-.014).applyMatrix4(pose)
   const offset=new Rp.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).transformDirection(pose)
   Rt.position.copy(target).addScaledVector(offset,.73)
   Rt.up.set(0,1,0).transformDirection(pose)
   Rt.lookAt(target);Rt.updateMatrixWorld()
 }
 if(!window.originalIndex)window.originalIndex=mesh.geometry.index
 const ids=[11222,11215,12443,11282]
 const idx=window.originalIndex.array
 if(!window.trials){
    window.trials={}
    for(const [name,faces] of [['A',[0,2,1,0,3,2]],['B',[1,3,2,1,0,3]]]){
      const ext=new idx.constructor(idx.length+6)
      ext.set(idx);ext.set(faces.map(i=>ids[i]),idx.length)
      window.trials[name]=new Rp.BufferAttribute(ext,1)
    }
 }
 mesh.geometry.setIndex(window.trials[window.mode]||window.originalIndex)
 const points=ids.map((i,j)=>{
    const v=mesh.getVertexPosition(i,new Rp.Vector3()).applyMatrix4(mesh.matrixWorld)
    return v.project(Rt).toArray()
 })
 window.mark=points
}
'''
anchor=b'function Rc(){'
assert raw.count(anchor)==1
raw=raw.replace(anchor,hook+anchor).replace(b'ja.afterCamera?.(s,',b'hairProbe();ja.afterCamera?.(s,')
original=work/'test.html'
original.write_bytes(raw)
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))

  page.goto(original.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  rows=[]
  for frame in [0,49,63,145,180,285,302,354]:
   for view in ['directed','profile','raised']:
    for mode in ['base','A','B']:
     data=page.evaluate('''([frame,view,mode])=>{
       window.angle=({profile:[90,0],raised:[90,25]})[view]??null
       window.mode=mode
       window.withStrands=true
       const raw=klk.capture(frame,{portrait:!!window.angle,fit:false,yaw:0,pitch:0,zoom:1,effects:true})
       return {raw,points:window.mark}
     }''',[frame,view,mode])
     assert not errors,errors
     stem=f'{frame}-{view}-{mode}'
     (work/f'{stem}.png').write_bytes(base64.b64decode(data['raw'].split(',')[1]))
     rows.append(dict(frame=frame,view=view,mode=mode,points=data['points']))
    print(frame,view,flush=True)
  (work/'state.json').write_text(json.dumps(rows))
 finally:ctx.close()

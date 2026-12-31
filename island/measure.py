"""Private image pairs testing only the Gaze insert geometry."""
from pathlib import Path
import os,sys,json,uuid,base64,hashlib
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
digest=hashlib.sha256(raw).hexdigest()
assert digest=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
hook=r"""
function eyeProbe(){
 const gaze=dx.getObjectByName('Shared_|_Gaze')
 const head=gaze.skeleton.bones.findIndex(b=>b.name.endsWith('Head'))
 const pose=gaze.skeleton.bones[head].matrixWorld.clone().multiply(gaze.skeleton.boneInverses[head])
 const [yaw,elevation]=window.angle??[0,0]
 const a=yaw*Math.PI/180,e=elevation*Math.PI/180
 const target=new Rp.Vector3(-.008,1.556,-.014).applyMatrix4(pose)
 const offset=new Rp.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).transformDirection(pose)
 Rt.position.copy(target).addScaledVector(offset,.73)
 Rt.up.set(0,1,0).transformDirection(pose)
 Rt.lookAt(target)
 Rt.updateMatrixWorld()
 if(window.eyeState)return
 const g=gaze.geometry
 const {position,skinIndex,skinWeight}=g.attributes
 const names=gaze.skeleton.bones.map(b=>b.name)
 const data=new Float32Array(position.count*3)
 const counts=[0,0]
 const v=new Rp.Vector3()
 const centers=[[-42.68,1535.77],[23.18,1537.37]]
 const tri=g.index.array
 const parents=Array.from({length:position.count},(_,i)=>i)
 const root=i=>{while(i!==parents[i])i=parents[i];return i}
 for(let i=0;i<tri.length;i+=3){
   parents[root(tri[i+1])]=root(tri[i])
   parents[root(tri[i+2])]=root(tri[i])
 }
 const components=new Map()
 for(let i=0;i<position.count;i++){
   for(let j=0;j<4;j++){
     if(skinWeight.getComponent(i,j)<=0)continue
     const bone=names[skinIndex.getComponent(i,j)]
     if(bone==='FaceGazeR')components.set(root(i),0)
     if(bone==='FaceGazeL')components.set(root(i),1)
   }
 }
 for(let i=0;i<position.count;i++){
   const id=components.get(root(i))??-1
   if(id<0)continue
   counts[id]++
   v.fromBufferAttribute(position,i).applyMatrix4(gaze.bindMatrix).multiplyScalar(1000)
   data[3*i]=v.x-centers[id][0]
   data[3*i+1]=v.y-centers[id][1]
   data[3*i+2]=id+1
 }
 if(counts.some(n=>n!==8901))throw Error('Unexpected insert membership '+counts)
 for(let k=0;k<tri.length;k+=3){
   const a=data[3*tri[k]+2],b=data[3*tri[k+1]+2],c=data[3*tri[k+2]+2]
   if(a!==b||b!==c)throw Error('Insert boundary crosses a face')
 }
 g.setAttribute('eyeProbe',new Rp.BufferAttribute(data,3))
 const radius={value:-1}
 const side={value:-1}
 const mat=gaze.material
 const previous=mat.onBeforeCompile
 mat.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer)
    shader.uniforms.eyeRadius=radius
    shader.uniforms.side=side
    shader.vertexShader='attribute vec3 eyeProbe; varying vec3 probeCoord;\n'+shader.vertexShader.replace('void main() {','void main() { probeCoord=eyeProbe;')
    shader.fragmentShader='uniform float eyeRadius; uniform float side; varying vec3 probeCoord;\n'+shader.fragmentShader.replace('void main() {','void main() { if(abs(probeCoord.z-side)<0.1 && length(probeCoord.xy)<=eyeRadius) discard;')
    if(!shader.vertexShader.includes('probeCoord=eyeProbe')||!shader.fragmentShader.includes('discard;'))throw Error('Probe unavailable')
 }
 mat.needsUpdate=true
 window.eyeState={radius,side,counts}
}
"""
anchor=b'function Rc(){'
raw=raw.replace(anchor,hook.encode()+anchor)
raw=raw.replace(b'ja.afterCamera?.(s,',b'eyeProbe();ja.afterCamera?.(s,')
dest=work/'test.html'
dest.write_bytes(raw)
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
  page.goto(dest.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  print(page.evaluate('eyeState.counts'),flush=True)
  rows=[]
  for frame in [10,48]:
   for yaw,elevation in [(0,0),(-5,-15),(30,0),(45,0),(55,0),(60,0),(65,0)]:
    for mask,side in [('base',-1),('R',1),('L',2)]:
     data=page.evaluate('''([f,y,e,side])=>{
       window.angle=[y,e]
       eyeState.radius.value=2.34
       eyeState.side.value=side
       return klk.capture(f,{portrait:true,yaw:0,pitch:0,zoom:2.1})
     }''',[frame,yaw,elevation,side])
     assert not errors,errors
     (work/f'{frame}_{yaw}_{elevation}_{mask}.png').write_bytes(base64.b64decode(data.split(',')[1]))
    rows.append([frame,yaw,elevation])
    print(frame,yaw,elevation,flush=True)
  (work/'state.json').write_text(json.dumps(dict(build=digest,chrome=ctx.browser.version,rows=rows)))
 finally:ctx.close()

import fs from 'node:fs'
import path from 'node:path'
import * as T from 'file:///C:/Projects/Bradd_VFX_Pages/studies/realtime/vendor/three.module.js'
import {GLTFLoader} from 'file:///C:/Projects/Bradd_VFX_Pages/studies/lab/vendor/GLTFLoader.js'
const read=n=>fs.readFileSync(path.join(process.argv[2],n))
const poses=JSON.parse(read('poses.json')),runs=[]
for(const step of [1,4,8,'adaptive']){
 const raw=read('Blade-09-x'+step+'.glb')
 const g=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')
 const mix=new T.AnimationMixer(g.scene),a=mix.clipAction(g.animations[0])
 a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()
 const root=g.scene.getObjectByName('BladeCarrier'),beam=new T.Vector3(),point=new T.Vector3()
 const rows=[]
 for(const r of poses){
  const f=r[0]
  mix.setTime((f+1)/24)
  g.scene.updateMatrixWorld(true)
  if(f===68){
   if([0,1,2].some(i=>beam.setFromMatrixColumn(root.matrixWorld,i).length()>1e-7))throw Error('Prop still visible')
   break
  }
  const source=new T.Matrix4().compose(new T.Vector3().fromArray(r,1),new T.Quaternion().fromArray(r,4),new T.Vector3().setScalar(r[8]))
  const grip=point.set(0,.126,0).applyMatrix4(root.matrixWorld)
  const palm=f>=15?grip.distanceTo(beam.fromArray(r,9))*1000:null
  let peak=0
  for(const p of [[0,0,0],[0,.126,0],[0,-1,0]]){
   peak=Math.max(peak,point.fromArray(p).applyMatrix4(root.matrixWorld).distanceTo(beam.fromArray(p).applyMatrix4(source))*1000)
  }
  rows.push([f,+peak.toFixed(6),palm===null?null:+palm.toFixed(6)])
 }
 runs.push({step,keys:g.animations[0].tracks[0].times.length,bytes:raw.length,rows})
}
fs.writeFileSync(new URL('trace.json',import.meta.url),JSON.stringify({three:T.REVISION,runs}))
for(const r of runs)console.log(r.step,r.bytes,r.rows.reduce((a,b)=>a[1]>b[1]?a:b),Math.max(...r.rows.map(x=>x[2])))

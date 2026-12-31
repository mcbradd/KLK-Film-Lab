import fs from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import * as T from 'file:///C:/Projects/Bradd_VFX_Pages/studies/realtime/vendor/three.module.js'
import { GLTFLoader } from 'file:///C:/Projects/Bradd_VFX_Pages/studies/lab/vendor/GLTFLoader.js'

const read = name => fs.readFileSync(new URL(name, import.meta.url))
const hash = data => createHash('sha256').update(data).digest('hex')
const meta = JSON.parse(read('wind09.json'))
const name=process.argv[2]||'wind09'
const glb=read(name+'.glb')
const bin = read('wind09.bin')
if(name==='wind09') assert.equal(hash(glb),meta.glbSha256)
assert.equal(hash(bin),meta.referenceSha256)
const ref = new Float32Array(bin.buffer,bin.byteOffset,bin.length/4)
const model = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'')

const meshes=[]
model.scene.traverse(obj=>{if(obj.isSkinnedMesh) meshes.push(obj)})
const ordered=meta.objects.map(([name])=>meshes.find(m=>m.name===T.PropertyBinding.sanitizeNodeName(name)))
const total=meta.objects.reduce((n,[name,count])=>n+count,0)
const output=new Float32Array(total*3*meta.samples.length)
const v=new T.Vector3()
const groups=[]
let offset=0
for(let i=0;i<ordered.length;i++){
  const mesh=ordered[i], count=meta.objects[i][1]
  const pos=mesh.geometry.attributes.position
  const base=new Map()
  const id=p=>p.toArray().map(x=>Math.round(x*1e5)).join(',')
  for(let j=0;j<count;j++){
    const key=id(v.fromArray(ref,offset+j*3))
    if(!base.has(key))base.set(key,[])
    base.get(key).push(j)
  }
  const map=[]
  for(let j=0;j<pos.count;j++){
    v.fromBufferAttribute(pos,j)
    let candidates=base.get(id(v))||[]
    if(!candidates.length) for(let k=0;k<count;k++) if(v.distanceTo(new T.Vector3().fromArray(ref,offset+k*3))<1e-6)candidates.push(k)
    assert(candidates.length)
    map.push(candidates)
  }
  console.log(mesh.name,count,pos.count,map.filter(a=>a.length>1).length,new Set(map.flat()).size)
  groups.push({mesh,map,offset,count})
  offset+=count*3
}
const mixer=new T.AnimationMixer(model.scene)
for(const clip of model.animations){
  const action=mixer.clipAction(clip)
  action.setLoop(T.LoopOnce,1)
  action.clampWhenFinished=true
  action.play()
}
const rows=[]
for(const [s,[frame,weight]] of meta.samples.entries()){
  mixer.setTime(frame/meta.fps)
  model.scene.updateMatrixWorld(true)
  const maxMM=[]
  for(const {mesh,map,offset,count} of groups){
    const start=s*total*3+offset
    const seen=new Set()
    let worst=0
    for(let j=0;j<map.length;j++){
      mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld)
      for(const k of map[j]){
        const index=start+k*3
        const error=v.distanceTo(new T.Vector3().fromArray(ref,index+total*3))
        if(seen.has(k)&&error>=new T.Vector3().fromArray(output,index).distanceTo(new T.Vector3().fromArray(ref,index+total*3))) continue
        v.toArray(output,index)
        seen.add(k)
      }
    }
    assert.equal(seen.size,count)
    for(let k=0;k<count;k++) worst=Math.max(worst,v.fromArray(output,start+3*k).distanceTo(new T.Vector3().fromArray(ref,start+3*k+total*3)))
    maxMM.push(worst*1000)
  }
  rows.push({frame:frame-1,weight,decoded:ordered[0].morphTargetInfluences[0],maxMM})
}
fs.writeFileSync(new URL(name+'.pose',import.meta.url),Buffer.from(output.buffer))
fs.writeFileSync(new URL(name+'.metrics.json',import.meta.url),JSON.stringify({sha:hash(glb),bytes:glb.length,clips:model.animations.map(a=>a.name),rows}))
console.log(name,rows[0],rows[28],groups.map((_,j)=>Math.max(...rows.map(r=>r.maxMM[j]))))

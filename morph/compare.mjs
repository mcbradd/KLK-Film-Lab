import fs from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import * as T from 'file:///C:/Projects/Bradd_VFX_Pages/studies/realtime/vendor/three.module.js'
import { GLTFLoader } from 'file:///C:/Projects/Bradd_VFX_Pages/studies/lab/vendor/GLTFLoader.js'

const read = name => fs.readFileSync(new URL(name, import.meta.url))
const hash = data => createHash('sha256').update(data).digest('hex')
const meta = JSON.parse(read('reference.json'))
const name=process.argv[2]||'groom'
const glb=read(name+'.glb')
const bin = read('reference.bin')
if(name==='groom') assert.equal(hash(glb),meta.glbSha256)
assert.equal(hash(bin),meta.referenceSha256)
const ref = new Float32Array(bin.buffer,bin.byteOffset,bin.length/4)
const model = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'')
const mesh = model.scene.getObjectByProperty('isSkinnedMesh',true)
assert.equal(mesh.morphTargetDictionary[meta.key],0)
const {position} = mesh.geometry.attributes
const morph = mesh.geometry.morphAttributes.position[0]
assert(mesh.geometry.morphTargetsRelative)
const count = meta.vertexCount, size = 3*count
assert.equal(ref.length,size*(2+meta.samples.length*2))
const v = new T.Vector3()
const vec = (offset,i) => new T.Vector3().fromArray(ref,offset+3*i)
const id = p => p.toArray().map(x=>Math.round(x*1e6)).join(',')
const basis = new Map()
for(let i=0;i<count;i++){
  const name=id(vec(0,i))
  if(!basis.has(name)) basis.set(name,[])
  basis.get(name).push(i)
}
let maxLocal = 0
const mapping = []
for(let i=0;i<position.count;i++){
  const p=v.fromBufferAttribute(position,i)
  const matches=basis.get(id(p))||[]
  if(!matches.length) for(let j=0;j<count;j++) if(p.distanceTo(vec(0,j))<1e-6) matches.push(j)
  assert(matches, 'No basis match at '+i)
  const delta=new T.Vector3().fromBufferAttribute(morph,i)
  const errors=matches.map(j=>delta.distanceTo(vec(size,j).sub(vec(0,j))))
  maxLocal=Math.max(maxLocal,Math.min(...errors))
  mapping.push(matches[errors.indexOf(Math.min(...errors))])
}
const mixer = new T.AnimationMixer(model.scene)
const actions = model.animations.map(clip=>{
  const action=mixer.clipAction(clip)
  action.setLoop(T.LoopOnce,1)
  action.clampWhenFinished=true
  return action.play()
})
const track=model.animations.flatMap(clip=>clip.tracks).find(track=>track.name.endsWith('.morphTargetInfluences'))
const samples=meta.samples.map(([frame,weight],s)=>{
  mixer.setTime(frame/meta.fps)
  model.scene.updateMatrixWorld(true)
  const decoded=mesh.morphTargetInfluences[0]
  const posed=(2+2*s)*size
  let maxOffset=0,maxPose=0,peak=0,decodedPeak=0
  for(let i=0;i<position.count;i++){
    const j=mapping[i]
    const target=vec(posed,j)
    const delta=target.clone().sub(vec(posed+size,j))
    const actual=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld)
    maxPose=Math.max(maxPose,actual.distanceTo(target))
    mesh.morphTargetInfluences[0]=0
    actual.sub(mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld))
    mesh.morphTargetInfluences[0]=decoded
    maxOffset=Math.max(maxOffset,actual.distanceTo(delta))
    peak=Math.max(peak,delta.length())
    decodedPeak=Math.max(decodedPeak,actual.length())
  }
  return {frame,weight,decoded,weightError:Math.abs(weight-decoded),maxOffsetMM:1000*maxOffset,maxPoseMM:1000*maxPose,peakMM:peak*1000,decodedPeakMM:decodedPeak*1000}
})
const summarize = rows => Object.fromEntries(['weightError','maxPoseMM','maxOffsetMM'].map(k=>[k,Math.max(...rows.map(row=>row[k]))]))
const result = {three:T.REVISION,node:process.version,glbSha256:hash(glb),bytes:glb.length,
  clips:model.animations.map(clip=>clip.name),vertices:position.count,matched:new Set(mapping).size,
  maxLocalMM:maxLocal*1000,weightKeys:track.times.length,firstTime:track.times[0],
  wholeFrames:summarize(samples.filter(row=>Number.isInteger(row.frame))),quarterFrames:summarize(samples.filter(row=>row.frame%0.25===0)),eighthFrames:summarize(samples.filter(row=>row.frame%0.125===0)),independent:summarize(samples.filter(row=>row.frame%0.125!==0)),samples}
fs.writeFileSync(new URL(name+'.json',import.meta.url),JSON.stringify(result,null,2))
console.log(result.wholeFrames,result.quarterFrames,result.independent,result.matched,result.vertices,result.maxLocalMM)

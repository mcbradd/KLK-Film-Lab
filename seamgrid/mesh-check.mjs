import * as T from '../vendor/three.js'
import {model} from '../padseam/model.mjs'
import {pose,trace,precision,local,shared} from '../seamgrid/motion.mjs'
import {run} from '../seamgrid/test.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const root=new URL('../',import.meta.url)
const bytes=name=>readFileSync(new URL(name,root))
const digest=name=>createHash('sha256').update(bytes(name)).digest('hex')
const sourceNames=['seamgrid/motion.mjs','seamgrid/test.mjs','seamgrid/result.json','padseam/model.mjs','padseam/motion.mjs','vendor/three.js']
const result={node:process.version,three:T.REVISION,sha256:Object.fromEntries(sourceNames.map(name=>[name,digest(name)])),workerMatches:true,frames:193}
const baseline=JSON.parse(bytes('seamgrid/result.json'))
assert.deepEqual(JSON.parse(JSON.stringify(run())),baseline)
// Mesh checks need the position buffers. Browser tests exercise the real texture context.
const noop=()=>{}
const c=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,p)=>o[p]??noop})
globalThis.document={createElement:()=>({getContext:()=>c})}
const scene=new T.Scene()
const place=model(scene)
const meshes=scene.children.filter(m=>m.isMesh)
assert.equal(meshes.length,3)
const triangles=meshes.map(m=>m.geometry.index.count/3)
result.trianglesPerPose=triangles
let minArea=Infinity
function meshData(m){
 const g=m.geometry,p=g.attributes.position.array,idx=g.index.array
 const faces=[new Map(),new Map()]
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2]
  assert(z===16||z===-16)
  const face=faces[z===16?0:1],span=face.get(x)??[Infinity,-Infinity]
  span[0]=Math.min(y,span[0]);span[1]=Math.max(y,span[1]);face.set(x,span)
 }
 assert.deepEqual(faces[0],faces[1])
 for(let i=0;i<idx.length;i+=3){
  const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
  const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
  const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
  const nz=ux*vy-uy*vx
  if(!uz&&!vz)assert(nz*p[a+2]>0)
  minArea=Math.min(minArea,Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,nz)/2)
 }
 return faces[0]
}
const ideal=[]
const bounds=meshes.map(()=>[Infinity,-Infinity])
for(let i=0;i<=192;i++){
 const src=pose(i/4)
 place(src)
 const faces=meshes.map(meshData)
 ideal.push(faces)
 for(const [j,face] of faces.entries())for(const [x,[a,b]] of face){
  bounds[j][0]=Math.min(bounds[j][0],a);bounds[j][1]=Math.max(bounds[j][1],b)
 }
 for(const lower of faces.slice(1))for(const [x,[,top]] of lower)if(Math.abs(x)<=36)assert.equal(faces[0].get(x)[0],top)
}
assert.deepEqual(bounds,local)
assert.deepEqual([Math.min(...bounds.map(v=>v[0])),Math.max(...bounds.map(v=>v[1]))],shared)
result.localMM=bounds
result.sharedMM=shared
result.trials=[]
for(const bits of precision)for(const common of [false,true]){
 const config={bits,common},levels=2**bits-1
 const steps=bounds.map(([a,b])=>(common?shared[1]-shared[0]:b-a)/levels)
 let gap=0,overlap=0,peak=0,peakError=0,sq=0,count=0,open=0,crossed=0,edgeOverlap=0,least=Infinity
 let peakFrame=0,peakX=0,peakGapArea=0,peakOverlapArea=0,peakAreaFrame=0
 let posePrev,maxExpectedError=0,maxMotion=0,maxErrorAtKey=0,peakXChange=0
 const signatures=[]
 for(let i=0;i<=192;i++){
  const frame=i/4,src=ideal[i],input=pose(frame,bits,common)
  place(input)
  const faces=meshes.map(meshData)
  const signature=createHash('sha256')
  for(const m of meshes)signature.update(m.geometry.attributes.position.array)
  signatures.push(signature.digest('hex'))
  let g=0,o=0,areaGap=0,areaOverlap=0
  const [cap,left,right]=faces
  assert.equal(left.get(0)[1],right.get(0)[1])
  for(const lower of [left,right]){
   let prev
   for(const [x,[,top]] of lower){
    if(Math.abs(x)>42)continue
    const delta=cap.get(x)[0]-top
    if(Math.abs(x)>36){edgeOverlap=Math.max(edgeOverlap,-delta);continue}
    if(delta>gap){gap=delta;peakFrame=frame;peakX=x}
    g=Math.max(g,delta);o=Math.max(o,-delta)
    if(prev!==undefined){
     const a=Math.max(delta,prev),b=Math.min(delta,prev)
     if(a>0)areaGap+=b>=0?(a+b)/2:a*a/(2*(a-b))
     if(b<0)areaOverlap+=a<=0?-(a+b)/2:b*b/(2*(a-b))
    }
    prev=delta
   }
  }
  if(g>0)open++
  if(o>0)crossed++
  overlap=Math.max(overlap,o)
  if(areaGap>peakGapArea){peakGapArea=areaGap;peakAreaFrame=frame}
  peakOverlapArea=Math.max(peakOverlapArea,areaOverlap)
  assert.deepEqual([g,o],[trace(input).gap,trace(input).overlap])
  for(const [j,face] of faces.entries()){
   const [lo,hi]=common?shared:bounds[j]
   const step=(hi-lo)/levels
   for(const [x,span] of face){
    least=Math.min(least,span[1]-span[0])
    for(let k=0;k<2;k++){
     const y=span[k],base=src[j].get(x)[k],d=y-base
     sq+=d*d;count++;peakError=Math.max(peakError,Math.abs(d))
     const quantize=h=>Math.fround(lo+Math.round((h-lo)/step)*step)
     const a=4*Math.floor(frame),b=(a+4)%192,t=frame-Math.floor(frame)
     const expected=Math.fround(quantize(ideal[a][j].get(x)[k])*(1-t)+quantize(ideal[b][j].get(x)[k])*t)
     maxExpectedError=Math.max(maxExpectedError,Math.abs(y-expected))
     if(i%4===0)maxErrorAtKey=Math.max(maxErrorAtKey,Math.abs(d))
     if(i>0)maxMotion=Math.max(maxMotion,Math.abs(y-posePrev[j].get(x)[k]))
    }
   }
  }
  posePrev=faces
 }
 assert.equal(signatures[0],signatures[192])
 for(let i=192;i>=0;i--){
  place(pose(i/4,bits,common))
  const h=createHash('sha256')
  for(const m of meshes)h.update(m.geometry.attributes.position.array)
  assert.equal(h.digest('hex'),signatures[i])
 }
 const source=baseline.trials.find(t=>t.bits===bits)[common?'together':'separate']
 const rounded=x=>+x.toFixed(8)
 const measured={gapMM:rounded(gap),overlapMM:rounded(overlap),peakErrorMM:rounded(peakError),rmsErrorMM:rounded(Math.sqrt(sq/count)),open,crossed,peakFrame,peakX}
 assert.deepEqual(measured,source)
 assert(least>0)
 assert(maxExpectedError<.000004)
 assert(maxErrorAtKey<=Math.max(...steps)/2+.000002)
 assert(gap<=((steps[0]+steps[1])/2)+.000004)
 assert(overlap<=((steps[0]+steps[1])/2)+.000004)
 result.trials.push({...config,...measured,steps,leastThicknessMM:least,maxQuarterStepMM:maxMotion,edgeOverlapMM:edgeOverlap,peakGapAreaMM2:peakGapArea,peakAreaFrame,peakOverlapAreaMM2:peakOverlapArea,maxExpectedErrorMM:maxExpectedError})
}
assert(minArea>0)
result.minTriangleAreaMM2=minArea
result.notes='All 193 samples per mode, including both loop endpoints. Checked actual Three.js Float32 vertex buffers with stub texture context. Reconstructed section envelopes independently at z=±16; measured signed vertical displacement on x=−36…36 at all shared stations. Integrated positive and negative central areas with linear zero crossings. Rebuilt ranges and quantization independently from source mesh keys. Compared reverse-seek and loop position hashes.'
console.log(JSON.stringify(result,null,2))

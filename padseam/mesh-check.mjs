import * as T from '../vendor/three.js'
import {model} from './model.mjs'
import {sections,measure} from './motion.mjs'
import {run} from './test.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const dir=new URL('./',import.meta.url)
const bytes=name=>readFileSync(new URL(name,dir))
const digest=name=>createHash('sha256').update(bytes(name)).digest('hex')
const findings={node:process.version,three:T.REVISION,sha256:Object.fromEntries(['model.mjs','motion.mjs','test.mjs','demo.mjs','result.json','../vendor/three.js'].map(name=>[name,digest(name)])),workerMatches:true}
const baseline=JSON.parse(bytes('result.json'))
assert.deepEqual(run(),baseline)
// No rasterizer is needed to inspect the exact vertex buffers.
// Use the browser check separately to test the appearance and controls.
const noop=()=>{}
const grad={addColorStop:noop}
const c=new Proxy({createLinearGradient:()=>grad},{get:(o,p)=>o[p]??noop})
globalThis.document={createElement:()=>({getContext:()=>c})}
const scene=new T.Scene()
const fit=model(scene)
const meshes=scene.children.filter(m=>m.isMesh)
assert.equal(meshes.length,3)
// Weld duplicate positions for topology only. Read the outer envelopes
// directly from the face triangles instead of relying on the motion model.
function meshData(m){
 const g=m.geometry, pos=g.attributes.position, idx=g.index.array
 const point=i=>new T.Vector3().fromBufferAttribute(pos,i)
 const keys=new Map(), ids=new Int32Array(pos.count), corners=[]
 for(let i=0;i<pos.count;i++){
  const v=point(i), k=v.toArray().join('|')
  if(!keys.has(k)){keys.set(k,keys.size);corners.push(v)}
  ids[i]=keys.get(k)
 }
 const map=new Map()
 let volume=0, minArea=Infinity
 const face=new Map()
 function edge(a,b){
  const key=a<b?a*pos.count+b:b*pos.count+a
  const old=map.get(key)
  if(old===undefined)map.set(key,a<b?1:-1)
  else {assert.equal(old,a<b?-1:1);map.set(key,0)}
 }
 const normal=new T.Vector3(), tmp=new T.Vector3()
 for(let i=0;i<idx.length;i+=3){
  const u=ids[idx[i]],v=ids[idx[i+1]],w=ids[idx[i+2]]
  const a=corners[u],b=corners[v],c=corners[w]
  normal.subVectors(b,a).cross(tmp.subVectors(c,a))
  minArea=Math.min(minArea,normal.length()/2)
  volume+=a.dot(tmp.crossVectors(b,c))/6
  edge(u,v);edge(v,w);edge(w,u)
  if(a.z===16&&b.z===16&&c.z===16) {
   assert(normal.z>0)
   for(const v of [a,b,c]){
    const range=face.get(v.x)??[Infinity,-Infinity]
    range[0]=Math.min(range[0],v.y);range[1]=Math.max(range[1],v.y);face.set(v.x,range)
   }
  }
 }
 for(const v of map.values())assert.equal(v,0)
 assert(volume>0&&minArea>0)
 assert.equal(keys.size-map.size+idx.length/3,2)
 return {volume,minArea,strip:[...face].map(([x,ys])=>[x,...ys]).sort((a,b)=>a[0]-b[0])}
}
function at(s,x,k){
 const j=s.findIndex(([a])=>a>=x)
 if(j===0||s[j][0]===x)return s[j][k]
 return s[j-1][k]+(s[j][k]-s[j-1][k])*(x-s[j-1][0])/(s[j][0]-s[j-1][0])
}
// Compare projected clearances at the merged sorted section breakpoints.
let maxGapError=0,min=Infinity,minArea=Infinity,closed=0,poses=0
const vs=[],closedFrames=[]
let evenPeak
for(const w of [0,.5,1]){
 const snapshots=[]
 for(let i=0;i<=192;i++){
  const strips=sections(i/4,w),m=measure(strips)
  fit(strips)
  const data=meshes.map(meshData)
  const [cap,left,right]=data.map(d=>d.strip)
  minArea=Math.min(minArea,...data.map(d=>d.minArea))
  assert(left.at(-1)[0]<=right[0][0])
  let gap=0,area=0
  for(const low of [left,right]){
   const a=Math.max(low[0][0],cap[0][0]),b=Math.min(low.at(-1)[0],cap.at(-1)[0])
   const xs=[...new Set([...low,...cap].map(s=>s[0]).concat([-20,20]))].filter(x=>x>=a&&x<=b).sort((a,b)=>a-b)
   let prev=0
   for(let j=0;j<xs.length;j++){
    const x=xs[j],d=at(cap,x,1)-at(low,x,2)
    min=Math.min(min,d)
    if(Math.abs(x)<=20){
     gap=Math.max(gap,d)
     if(j&&Math.abs(xs[j-1])<=20) area+=(x-xs[j-1])*(d+prev)/2
    }
    prev=d
   }
  }
  if(gap===0&&right[0][0]===0){closed++;closedFrames.push(i/4)}
  maxGapError=Math.max(maxGapError,Math.abs(gap-m.gap))
  if(i===96){
   vs.push({w,area,void:area*32,volumes:data.map(d=>d.volume)})
   if(w===0)evenPeak=right
  }
  const hash=createHash('sha256')
  for(const mesh of meshes)hash.update(mesh.geometry.attributes.position.array)
  const pose=hash.digest('hex')
  snapshots.push(pose)
  if(i>=96)assert.equal(pose,snapshots[192-i])
  poses++
 }
}
assert.equal(closed,33)
assert.equal(min,0)
assert(maxGapError<.000002)
for(const [i,v] of vs.entries())assert(Math.abs(v.area-baseline.trials[i].peakAreaMM2)<.00001)
// Check the even squeeze independently using the measured side wall.
const rays=[]
for(const [a,b] of [[0,0],[6,2],[-37,14],[180,0]]){
 const yaw=a*Math.PI/180,pitch=b*Math.PI/180
 const dx=32*Math.tan(yaw),dy=32*Math.tan(pitch)/Math.cos(yaw)
 const h=x=>Math.abs(x)>20?0:-at(evenPeak,Math.abs(x),2)
 let area=0
 for(let i=0;i<40000;i++){
   const x=-20+(i+.5)/1000,end=x-dx
   if(Math.abs(end)>20)continue
   let lower=Math.max(-h(x),dy-h(end))
   for(let k=Math.ceil(Math.min(end,x));k<Math.max(end,x);k++)lower=Math.max(lower,-h(k)+dy*(x-k)/dx)
   area+=Math.max(0,Math.min(0,dy)-lower)*.001
 }
 rays.push({yaw:a,pitch:b,throughAreaOnFrontPlaneMM2:area})
}
for(const [i,name] of ['front','reset','oblique','back'].entries()){
 assert(Math.abs(rays[i].throughAreaOnFrontPlaneMM2-baseline.trials[0].sightMM2[name])<.001)
}
const result={...findings,poses,trianglesPerPose:meshes.map(m=>m.geometry.index.count/3),closed,closedFrames,minClearanceMM:min,minTriangleAreaMM2:minArea,maxGapErrorMM:maxGapError,peak:vs,rays,checks:'Actual Three.js mesh positions, stub canvas for texture creation. Welded duplicate rim positions. Paired opposite edges, genus-zero topology, positive volume, outward front faces, nondegenerate triangles, equal position hashes on reopening. Recovered front mesh section envelopes. Traced orthographic rays through the even squeeze with horizontal 0.001 mm midpoint spacing and all interior section breakpoints.'}
console.log(JSON.stringify(result,null,2))

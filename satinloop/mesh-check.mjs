import * as T from '../vendor/three.js'
import {ribbon,inspect,rolls,n,width,last} from './motion.mjs'
import {run} from './test.mjs'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=new URL('./',import.meta.url)
const bytes=name=>readFileSync(new URL(name,root))
const digest=name=>createHash('sha256').update(bytes(name)).digest('hex')
const names=['motion.mjs','test.mjs','result.json','../vendor/three.js']
const result={node:process.version,three:T.REVISION,sha256:Object.fromEntries(names.map(name=>[name,digest(name)])),workerMatches:true,stations:n+1,samples:last*2+1}
const baseline=JSON.parse(bytes('result.json'))
assert.deepEqual(JSON.parse(JSON.stringify(run())),baseline)
const V=arr=>new T.Vector3(...arr)
const Y=V([0,1,0])
const angle=(a,b)=>Math.atan2(a.clone().cross(b).length(),a.dot(b))*180/Math.PI
const reflect=(v,w)=>v.clone().addScaledVector(w,-2*v.dot(w)/w.lengthSq())
const round=x=>+x.toFixed(6)
function curve(frame,u){
 const phase=frame*Math.PI/48
 const a=2*Math.PI*(u-5/16)
 const drive=.55*(1+Math.cos(phase)),swing=-.57*Math.sin(phase)
 return V([1.64*Math.cos(a)+drive*(1-u)**3,1.53*Math.sin(a)+.28*drive*(1-u)**2,
 .36*(a-Math.sin(a)+5*Math.PI/8-Math.PI)+swing*(Math.sin(a)+Math.sin(5*Math.PI/8))])
}
function tangent(frame,u){
 const h=1e-5
 const p=curve(frame,u+h).sub(curve(frame,u-h)).multiplyScalar(8)
 return p.sub(curve(frame,u+2*h)).add(curve(frame,u-2*h)).normalize()
}
let maxTangentError=0,maxCenterError=0,maxSpinError=0,maxCarryError=0,minYCross=Infinity
let worstTurn=0,loops=0,pairs=0
const rendered=[]
for(const roll of rolls)for(const transport of [false,true]){
 let prev,maxTurn=0,minSpan=Infinity,maxHalf=0,segment,peakFrame,temporalPeak,peakSpatialTwist=0
 let endDrift=0
 for(let i=0;i<=last*2;i++){
  const frame=i/2,rows=ribbon(frame,transport,roll)
  let priorT,priorAxis,priorAcross
  for(const [j,row] of rows.entries()){
   const u=j/n,t=V(row.tangent),a=V(row.across)
   const c=curve(frame,u)
   maxCenterError=Math.max(maxCenterError,c.distanceTo(V(row.center)))
   maxTangentError=Math.max(maxTangentError,t.distanceTo(tangent(frame,u)))
   const ref=Y.clone().cross(t)
   minYCross=Math.min(minYCross,ref.length())
   let axis=ref.normalize()
   if(transport&&j){
    // Product of two reflections maps prior tangent to current tangent by the shortest turn.
    axis=reflect(reflect(priorAxis,priorT),priorT.clone().add(t))
    const q=new T.Quaternion().setFromUnitVectors(priorT,t)
    maxCarryError=Math.max(maxCarryError,axis.distanceTo(priorAxis.clone().applyQuaternion(q)))
   }
   const degrees=52+roll*u
   const signed=Math.atan2(t.dot(axis.clone().cross(a)),axis.dot(a))*180/Math.PI
   maxSpinError=Math.max(maxSpinError,Math.abs(signed-degrees-360*Math.round((signed-degrees)/360)))
   if(j){
    const turn=angle(priorAcross,a)
    if(turn>maxTurn){maxTurn=turn;segment=j-1;peakFrame=frame}
    const span=priorAcross.clone().add(a).length()/2
    minSpan=Math.min(minSpan,span)
    const carried=priorAcross.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(priorT,t))
    const twist=Math.atan2(t.dot(carried.clone().cross(a)),carried.dot(a))*180/Math.PI
    if(transport)assert(Math.abs(twist-roll/n)<1e-9)
    peakSpatialTwist=Math.max(peakSpatialTwist,Math.abs(twist))
    worstTurn=Math.max(worstTurn,angle(priorT,t))
    pairs++
   }
   if(prev){
    const temporal=angle(V(prev[j].across),a)
    if(temporal>maxHalf){maxHalf=temporal;temporalPeak=[frame,j]}
   }
   priorAxis=axis;priorT=t;priorAcross=a
  }
  if(frame===last){assert.deepEqual(rows,ribbon(0,transport,roll));loops++}
  const fine=ribbon(frame,true,roll,n*3)
  if(transport)for(let j=0;j<=n;j++)endDrift=Math.max(endDrift,angle(V(rows[j].across),V(fine[j*3].across)))
  prev=rows
 }
 const observed={maxTurnDeg:round(maxTurn),peakFrame,segment,minWidthPercent:round(100*minSpan),maxHalfFrameDeg:round(maxHalf)}
 assert.deepEqual(observed,baseline.trials.find(t=>t.roll===roll)[transport?'carried':'fixed'])
 rendered.push({roll,transport,...observed,temporalPeak,peakSpatialTwistDeg:peakSpatialTwist,largestCoarseFineDifferenceDeg:transport?endDrift:null})
}
assert(maxCenterError<1e-12&&maxTangentError<1e-8&&maxSpinError<1e-9&&maxCarryError<1e-9)
assert.throws(()=>ribbon(48,false,90,240),/Degenerate/)
assert.doesNotThrow(()=>ribbon(48,true,90,240))
Object.assign(result,{pairs,loops,maxCenterError,maxTangentError,maxSpinErrorDeg:maxSpinError,maxCarryError,minYCross,worstTangentTurnDeg:worstTurn,rendered,exactPoleAt:{frame:48,u:5/16,stationAt240:75}})
result.notes='Compared analytic guide with fourth-order finite differences. Used two reflections to recover the unrolled axis and a shortest-arc quaternion as an independent check. Verified signed roll and station twist. Width is the distance between the midpoints of corresponding longitudinal edges. Intervals include the duplicated endpoint.'
import {model} from './model.mjs'
result.sha256['model.mjs']=digest('model.mjs')
const scene=new T.Scene()
const place=model(scene)
const strip=scene.children.find(o=>o.isMesh)
const clip=scene.children.find(o=>o.isGroup)
const geo=strip.geometry,pos=geo.attributes.position,axis=geo.attributes.widthAxis,uv=geo.attributes.uv
const columns=pos.count/(n+1),idx=geo.index.array
assert.equal(columns,17)
const points=Array.from({length:pos.count},()=>new T.Vector3())
const unitNormal=new T.Vector3(),temp=new T.Vector3()
let minArea=Infinity,maxHemiError=0,maxRootError=0,maxCenterErrorMesh=0,maxWidthError=0,maxAcrossError=0,maxPositionError=0,minNormal=Infinity,maxAxisError=0
const mesh=[]
for(const roll of rolls)for(const transport of [false,true]){
 let narrow=Infinity,first,segment,peakFrame,negative=0,count=0,peakDot=1,minimumArea=Infinity,reverseSegments=new Set()
 let temporalMax=0,spatialMax=0,prior=[]
 for(let i=0;i<=last*2;i++){
  const frame=i/2,rows=ribbon(frame,transport,roll)
  place(rows)
  const head=V(rows[0].across)
  maxRootError=Math.max(maxRootError,clip.position.distanceTo(V(rows[0].center)),Y.clone().applyQuaternion(clip.quaternion).distanceTo(head))
  const h=createHash('sha256').update(pos.array).update(axis.array).digest('hex')
  if(i===0)first=h
  if(i===last*2)assert.equal(first,h)
  for(let j=0;j<pos.count;j++){
   points[j].fromBufferAttribute(pos,j)
   const normal=temp.fromBufferAttribute(geo.attributes.normal,j)
   minNormal=Math.min(minNormal,normal.length())
   const k=Math.floor(j/columns),v=j%columns,center=V(rows[k].center),across=V(rows[k].across)
   const t=v/(columns-1)*2-1
   const expected=center.clone().addScaledVector(across,width*t/2).addScaledVector(V(rows[k].tangent).cross(across),.04*(1-t*t))
   maxPositionError=Math.max(maxPositionError,points[j].distanceTo(expected))
   maxAxisError=Math.max(maxAxisError,temp.fromBufferAttribute(axis,j).distanceTo(across))
   assert(Math.abs(uv.getY(j)-v/(columns-1))<1e-7)
  }
  const hemis=[]
  for(let j=0;j<=n;j++){
   const k=j*columns,left=points[k],right=points[k+columns-1]
   const mid=left.clone().lerp(right,.5),across=right.clone().sub(left)
   maxCenterErrorMesh=Math.max(maxCenterErrorMesh,mid.distanceTo(V(rows[j].center)))
   maxWidthError=Math.max(maxWidthError,Math.abs(across.length()-width))
   const dir=across.clone().normalize()
   maxAcrossError=Math.max(maxAcrossError,dir.distanceTo(V(rows[j].across)))
   hemis.push(dir)
   if(i)temporalMax=Math.max(temporalMax,angle(prior[j],dir))
   if(j){
    spatialMax=Math.max(spatialMax,angle(hemis[j-1],dir))
    const l=left.clone().lerp(points[k-columns],.5),r=right.clone().lerp(points[k-1],.5)
    const span=l.distanceTo(r)
    const ideal=V(rows[j-1].across).add(V(rows[j].across)).length()*width/2
    maxHemiError=Math.max(maxHemiError,Math.abs(span-ideal))
    if(span<narrow){narrow=span;segment=j-1;peakFrame=frame}
   }
  }
  prior=hemis
  for(let t=0;t<idx.length;t+=3){
   const a=points[idx[t]],b=points[idx[t+1]],c=points[idx[t+2]]
   unitNormal.subVectors(b,a).cross(temp.subVectors(c,a))
   const area=unitNormal.length()/2
   minimumArea=Math.min(minimumArea,area)
   const station=Math.floor(idx[t]/columns)
   const faceNormal=V(rows[station].tangent).cross(V(rows[station].across))
   const dot=unitNormal.normalize().dot(faceNormal)
   peakDot=Math.min(peakDot,dot)
   if(dot<0){negative++;reverseSegments.add(station)}
   count++
  }
 }
 minArea=Math.min(minArea,minimumArea)
 mesh.push({roll,transport,segment,peakFrame,minWidthPercent:100*narrow/width,spatialMaxDeg:spatialMax,temporalMaxDeg:temporalMax,minimumArea,negativeAgainstFirstStationNormal:negative,reverseSegments:[...reverseSegments],lowestNormalDot:peakDot,triangleSamples:count})
}
assert(minArea>0&&minNormal>.99999&&maxWidthError<.000001&&maxRootError<1e-12&&maxPositionError<.000001)
result.mesh={triangles:idx.length/3,minArea,maxHemiError,maxRootError,maxCenterErrorMesh,maxWidthError,maxAcrossError,maxPositionError,minNormal,maxAxisError,measurements:mesh}
result.notes+=' Mesh checks use the actual Three.js Float32 buffers and index list. Signed normal comparisons are against the analytical station normal of each triangle’s first vertex. A negative value indicates a large local turn relative to that station, not a zero-area triangle.'
console.log(JSON.stringify(result,null,2))

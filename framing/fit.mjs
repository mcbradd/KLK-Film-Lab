import {actor,scene,camera,sha,film,T} from './scene.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const work=process.env.FIT_WORK
const train=process.argv[2]==='train',radius=process.argv[2]==='radius'
const key=resolve(work,'fit.json')
const track=train?null:JSON.parse(readFileSync(key))
const V=new T.Vector3(),c=new T.Vector3(),aux=new T.Vector3(),xyz=new Float64Array(600000)
const rows=[]
const encoded=film.toString().split('data-resource="framing">')[1].split('<')[0]
const poses=JSON.parse(Buffer.from(encoded,'base64')).poses
let n=0,total=0
const far=center=>{
 let d=0,which
 for(let j=0;j<n;j+=3){
  const x=xyz[j]-center.x,y=xyz[j+1]-center.y,z=xyz[j+2]-center.z
  const r=x*x+y*y+z*z
  if(r>d){d=r;which=j}
 }
 return [Math.sqrt(d),which]
}
function fill(f,gain,settings={}){
 const state=actor.sample(f,{fit:true,look:'Mid',scarf:gain,pleats:gain,hair:gain,...settings})
 scene.updateMatrixWorld(true)
 n=0
 scene.traverse(mesh=>{
  if(!mesh.isMesh)return
  let owner=mesh
  while(owner.parent!==scene)owner=owner.parent
  if(owner.name==='Ignition | left cuff')return
  if(owner.name==='Deploy | collar pivot'&&!state.info.wings)return
  if(owner.name==='Scissor Blade | mount'&&f>=68)return
  if(mesh.isSkinnedMesh)mesh.skeleton.update()
  const count=mesh.geometry.attributes.position.count
  for(let k=0;k<count;k++){
   mesh.getVertexPosition(k,V).applyMatrix4(mesh.matrixWorld).toArray(xyz,n)
   n+=3
  }
 })
 if(n>xyz.length||n<200000)throw Error('Invalid visible set '+n)
 total+=n/3
 return state.target
}
if(process.argv[2]==='mixed'){
 const probes=[]
 function check(f,settings){
  fill(f,1,settings)
  const i=Math.floor(f),j=Math.min(i+1,360)
  c.fromArray(track[i]).lerp(aux.fromArray(track[j]),f-i)
  const margin=track[i][3]+(track[j][3]-track[i][3])*(f-i)-far(c)[0]
  return +(margin*1000).toFixed(4)
 }
 for(let f=0;f<=360;f+=2){
  probes.push([f,...[1,2,3,4,5,6].map(mask=>check(f,{scarf:mask&1,pleats:(mask>>1)&1,hair:(mask>>2)&1}))])
 }
 const loops=[]
 for(const f of [0,15,23,67.75,74,100,101,155,169,259,270.5,297.75,298,360]){
  for(let phase=0;phase<=360;phase+=4)loops.push([f,phase,check(f,{windFrame:phase})])
 }
 console.log(Math.min(...probes.flatMap(r=>r.slice(1))),Math.min(...loops.map(r=>r[2])))
 writeFileSync(new URL('mixed.json',import.meta.url),JSON.stringify({probes,loops,total}))
 process.exit(0)
}
const frames=train||radius?Array.from({length:721},(_,i)=>i/2):Array.from({length:1441},(_,i)=>i/4)
for(const gain of train||radius?[1]:[1,0,.5]){
 for(const f of frames){
  const base=fill(f,gain)
  if(train){
   c.copy(base)
   let min=Infinity,best
   for(let step=0;step<24;step++){
    const [r,index]=far(c)
    if(r<min){min=r;best=c.toArray()}
    aux.fromArray(xyz,index)
    c.lerp(aux,1/(step+3))
   }
   rows.push([f,...base.toArray(),...best,min])
  }else{
   const i=Math.floor(f),j=Math.min(i+1,360)
   const lerp=(a,b)=>a+(b-a)*(f-i)
   const r0=lerp(poses[i][3],poses[j][3]),r1=lerp(track[i][3],track[j][3])
   c.fromArray(track[i]).lerp(aux.fromArray(track[j]),f-i)
   const [a]=far(base),[b]=far(c)
   if(radius){rows.push([f,b]); continue}
   const theta=camera.fov*Math.PI/360
   function height(p,r){
    let hi=-Infinity,lo=Infinity
    const d=r/Math.sin(theta)+p.z
    for(let k=0;k<n;k+=3){
     const y=(xyz[k+1]-p.y)/(d-xyz[k+2])
     hi=Math.max(y,hi);lo=Math.min(y,lo)
    }
    return 50*(hi-lo)/Math.tan(theta)
   }
   rows.push([f,gain,r0-a,r1-b,height(base,r0),height(c,r1),r0,r1,c.distanceTo(base)].map(x=>+x.toFixed(6)))
  }
 }
 console.log(gain,total)
}
const out=radius?resolve(work,'radius.json'):train?resolve(work,'centers.json'):new URL('compare.json',import.meta.url)
writeFileSync(out,JSON.stringify({rows,total,build:sha(film)}))

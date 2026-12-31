import {actor,scene,camera,sha,film,source,mount,T} from './scene.mjs'
import {writeFileSync} from 'node:fs'
const vertex=new T.Vector3()
const rows=[],pitches=[0,15,35,60,85,-35,-60]
let total=0
for(let i=0;i<=1440;i++){
 const frame=i/4
 const {target,info}=actor.sample(frame,{fit:true})
 scene.updateMatrixWorld(true)
 const angle=camera.fov*Math.PI/360
 const distance=camera.position.distanceTo(target)
 const base=distance*Math.sin(angle)
 const planes=pitches.map(p=>{
  const a=p*Math.PI/180,s=Math.sin(a),c=Math.cos(a),t=1/Math.tan(angle)
  return [s,Math.hypot(c,t/camera.aspect),s+c*t,Math.abs(c-s*t),s-c*t,Math.abs(c+s*t)]
 })
 const required=pitches.map(()=>0)
 let radius=0,farMesh,top=-Infinity,bottom=Infinity
 scene.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  if(mesh.isSkinnedMesh)mesh.skeleton.update()
  const n=mesh.geometry.attributes.position.count
  total+=n
  for(let k=0;k<n;k++){
   const p=mesh.getVertexPosition(k,vertex).applyMatrix4(mesh.matrixWorld).sub(target)
   const xz=Math.sqrt(p.x*p.x+p.z*p.z),y=p.y
   const r2=p.lengthSq()
   if(r2>radius){radius=r2;farMesh=mesh.name}
   const ny=y/(distance-p.z)/Math.tan(angle)
   top=Math.max(top,ny);bottom=Math.min(bottom,ny)
   for(let j=0;j<planes.length;j++){
    const q=planes[j]
    required[j]=Math.max(required[j],y*q[0]+xz*q[1],y*q[2]+xz*q[3],y*q[4]+xz*q[5])
   }
  }
 })
 const round=x=>+x.toFixed(6)
 rows.push([frame,round(base),round(Math.sqrt(radius)),round((top-bottom)*50),farMesh,...required.map(d=>round(d*Math.sin(angle)))])
 if(i%240===0)console.log(frame,rows.at(-1).slice(1,5))
}
writeFileSync(new URL('trace.json',import.meta.url),JSON.stringify({build:sha(film),film:sha(source),mount:sha(mount),total,pitches,rows}))

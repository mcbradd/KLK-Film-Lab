import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=process.env.FILM_ROOT
if(!root)throw Error('Set FILM_ROOT')
const vendor=process.env.THREE_VENDOR
if(!vendor)throw Error('Set THREE_VENDOR to the local studies folder containing realtime and lab')
const T=await import(pathToFileURL(resolve(vendor,'realtime/vendor/three.module.js')))
const loaderURL=pathToFileURL(resolve(vendor,'lab/vendor/GLTFLoader.js')).href
if(T.REVISION!=='188')throw Error('Expected Three.js r188')
import {createHash} from 'node:crypto'
const html=readFileSync(resolve(root,'Senketsu-09.html'),'utf8')
const assets=Object.fromEntries(['film','wings','motion','framing','blade','mount','rest'].map(name=>[name,Buffer.from(html.match(new RegExp('data-resource="'+name+'">([^<]+)'))[1],'base64')]))
const sha=b=>createHash('sha256').update(b).digest('hex')
console.log(T.REVISION,sha(assets.film),sha(assets.wings))
const source=readFileSync(resolve(root,process.env.FILM_SOURCE+'/film.js'),'utf8')
const hashes={actorSHA:sha(assets.film),wingSHA:sha(assets.wings),sourceSHA:sha(source)}
if(hashes.actorSHA!=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'||
   hashes.wingSHA!=='a87c44bf13669a20513d525e5a77050a57a1d3110448f83a494c9f60fd5f89b8'||
   hashes.sourceSHA!=='1f77344cdb3205e4ee753cfb0f4432d9b614e74c7ce143d7d679cf5274773955')
  throw Error('Unexpected revision 09 inputs')
const stageSource=readFileSync(resolve(root,process.env.FILM_SOURCE+'/stage/stage.js'),'utf8')
const bladeSource=readFileSync(resolve(root,process.env.FILM_SOURCE+'/blade/mount.js'),'utf8')
const lightSource=readFileSync(resolve(root,process.env.FILM_SOURCE+'/portrait-light.js'),'utf8')
const actorModule=[stageSource,bladeSource,lightSource,source.slice(source.indexOf('export async'))].join('\n')
  .replace('const loader=new GLTFLoader()', 'const loader=new GLTFLoader().register(()=>({name:"geometry-only",loadTexture:()=>Promise.resolve(new T.Texture())}))')
const {createFilm}=await import('data:text/javascript;base64,'+Buffer.from('import {GLTFLoader} from "'+loaderURL+'"\n'+actorModule).toString('base64'))

const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,16/9,.02,80)
const film=await createFilm({THREE:T,scene,camera,assets,renderer:{shadowMap:{}}})
const actor=scene.children[0]
const face=actor.getObjectByName('Shared_|_Tripo_portrait')
const gaze=actor.getObjectByName('Shared_|_Gaze')
const bones=face.skeleton.bones
const find=name=>bones.find(b=>b.name===name)
const jaw=find('FaceJaw'),smirk=find('FaceSmirk'),head=find('mixamorigHead')
const bind=[jaw.position.clone(),smirk.position.clone()]
const ids=[...Array(face.geometry.attributes.position.count).keys()]
const v=()=>new T.Vector3()
const rest=ids.map(i=>v().fromBufferAttribute(face.geometry.attributes.position,i).applyMatrix4(face.bindMatrix).multiplyScalar(1000))
const tri=face.geometry.index.array
const eyes=[[-42.68,1535.77],[23.18,1537.37]].map(([x,y])=>{
 let best=Infinity,index=-1
 for(let i=0;i<gaze.geometry.attributes.position.count;i++){
  const p=v().fromBufferAttribute(gaze.geometry.attributes.position,i).applyMatrix4(gaze.bindMatrix).multiplyScalar(1000)
  const dist=Math.hypot(p.x-x,p.y-y)
  if(dist<best){best=dist;index=i}
 }
 return index
})
function evalPose(f){
 film.sample(f)
 scene.updateMatrixWorld(true)
 face.skeleton.update()
 const toRest=new T.Matrix4().fromArray(face.skeleton.boneMatrices,bones.indexOf(head)*16).invert()
 const sample=(obj,i)=>obj.getVertexPosition(i,v()).applyMatrix4(obj.matrixWorld).applyMatrix4(toRest).multiplyScalar(1000)
 return {toRest,sample}
}
const mid=evalPose(145)
const target=v().set(-6,1445,59)
const chin=ids.reduce((a,i)=>mid.sample(face,i).distanceTo(target)<mid.sample(face,a).distanceTo(target)?i:a)
const links=ids.map(()=>new Set())
for(let i=0;i<tri.length;i+=3)for(let j=0;j<3;j++){
 const a=tri[i+j],b=tri[i+(j+1)%3]
 links[a].add(b);links[b].add(a)
}
const dist=new Map([[chin,0]])
const todo=[chin]
while(todo.length){
 const a=todo.pop()
 for(const b of links[a]){
   const r=dist.get(a)+rest[a].distanceTo(rest[b])
   if(r<=10 && r<(dist.get(b)??Infinity)){dist.set(b,r);todo.push(b)}
 }
}
const patch=[...dist.keys()]
const index=face.geometry.attributes.skinIndex,weight=face.geometry.attributes.skinWeight
const weights=patch.map(i=>[0,1,2,3].map(j=>[bones[index.getComponent(i,j)].name,weight.getComponent(i,j)]).filter(a=>a[1]>0))

const getBind=b=>face.skeleton.boneInverses[bones.indexOf(b)].clone().invert()
const bindError=Math.max(...[jaw,smirk].map((b,i)=>v().setFromMatrixPosition(getBind(b.parent).invert().multiply(getBind(b))).distanceTo(bind[i])*1000))
console.log('bind error mm',bindError)
const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(5.795712025014642*Math.PI/180,-9.10841658043466*Math.PI/180,0,'XYZ'))
const projection=p=>p.clone().applyMatrix4(matrix)
const rows=[]
let gazeError=0,headError=0,cameraError=0
for(let i=0;i<=1440;i++){
 const f=i/4
 const pose=evalPose(f)
 const raw=patch.map(i=>pose.sample(face,i))
 const local=raw.map((p,j)=>p.distanceTo(rest[patch[j]]))
 const eye=eyes.map(i=>pose.sample(gaze,i))
 const e=eye.map(projection)
 const axis=e[1].clone().sub(e[0]);axis.z=0
 const span=axis.length();axis.normalize()
 const center=e[0].clone().lerp(e[1],.5)
 const horizontal=p=>projection(p).sub(center).dot(axis)/span*100
 const cam=camera.matrixWorld.clone()
 const drivers=[jaw,smirk]
 const current=drivers.map(b=>b.position.clone())
 const neck=find('mixamorigNeck')
 const old=neck.matrixWorld.clone()
 const skinHead=head.matrixWorld.clone().multiply(face.skeleton.boneInverses[bones.indexOf(head)])
 neck.matrixWorld.copy(skinHead).multiply(face.skeleton.boneInverses[bones.indexOf(neck)].clone().invert())
 const rigid=patch.map(i=>pose.sample(face,i))
 neck.matrixWorld.copy(old)
 const neckDelta=raw.map((v,j)=>v.clone().sub(rigid[j]))
 const neckMotion={chinMM:neckDelta[0].length(),maxMM:Math.max(...neckDelta.map(v=>v.length())),
    horizontalPct:horizontal(raw[0])-horizontal(rigid[0]),
    maxHorizontalPct:Math.max(...raw.map((v,j)=>Math.abs(horizontal(v)-horizontal(rigid[j]))))}
 const edges=patch.flatMap((a,j)=>patch.flatMap((b,k)=>j<k&&links[a].has(b)?[[j,k]]:[]))
 const strain=points=>Math.max(...edges.map(([j,k])=>Math.abs(points[j].distanceTo(points[k])/rest[patch[j]].distanceTo(rest[patch[k]])-1)*100))
 const strainPct=strain(raw),fixedNeckStrainPct=strain(rigid)
 const variants=[]
 for(const mask of [1,2,3]){
   drivers.forEach((b,j)=>b.position.copy(mask&(1<<j)?bind[j]:current[j]))
   scene.updateMatrixWorld(true);face.skeleton.update()
   const now=new T.Matrix4().fromArray(face.skeleton.boneMatrices,bones.indexOf(head)*16).invert()
   headError=Math.max(headError,...now.elements.map((v,i)=>Math.abs(v-pose.toRest.elements[i])))
   cameraError=Math.max(cameraError,...cam.elements.map((v,i)=>Math.abs(v-camera.matrixWorld.elements[i])))
   for(const [j,idx] of eyes.entries())gazeError=Math.max(gazeError,pose.sample(gaze,idx).distanceTo(eye[j]))
   const frozen=patch.map(i=>pose.sample(face,i))
   const delta=raw.map((v,j)=>v.clone().sub(frozen[j]))
   const at=patch.indexOf(chin)
   variants.push({chinMM:delta[at].length(),maxMM:Math.max(...delta.map(v=>v.length())),horizontalPct:horizontal(raw[at])-horizontal(frozen[at]),
      maxHorizontalPct:Math.max(...raw.map((v,j)=>Math.abs(horizontal(v)-horizontal(frozen[j]))) )})
 }
 drivers.forEach((b,j)=>b.position.copy(current[j]))
 rows.push({frame:f,strainPct,fixedNeckStrainPct,neck:neckMotion,restMM:local[0],patchRestMM:Math.max(...local),jaw:variants[0],smirk:variants[1],both:variants[2]})
}

writeFileSync('trace.json',JSON.stringify({rows,neckWeights:weights.map(w=>w.find(a=>a[0]==="mixamorigNeck")?.[1]??0),bindError,patchCount:patch.length,gazeError,headError,cameraError}))

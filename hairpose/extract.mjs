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

const strands=actor.getObjectByName('Shared_|_Strands')
const reference=[[95.1,1583.7,1.3],[100.1,1580.4,-.4],[104.2,1569.6,3.7],[97.6,1581.2,8.7]]
const ring=reference.map(p=>{
 const target=v().fromArray(p)
 const candidates=ids.filter(i=>rest[i].distanceTo(target)<.12)
 if(!candidates.length)throw Error('Missing ring vertex')
 console.log(candidates,rest[candidates[0]].toArray())
 return candidates[0]
})
const copies=[[11221,11222],[11214,11215,11216,11217],[12443],[11282]]
const models=[face,strands]
const view=(c)=>new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).elements
const data=[]
for(const f of [0,15,49,63,102,145,180,240,268,285,289,302,310,354,360]){
 const pose=evalPose(f)
 const directed=view(camera)
 const headFrame=pose.toRest.clone().invert()
 const sets=[]
 for(const mesh of models){
  const points=[]
  for(let i=0;i<mesh.geometry.attributes.position.count;i++)points.push(...pose.sample(mesh,i).toArray())
  sets.push({points,indices:Array.from(mesh.geometry.index.array)})
 }
 for(const group of copies){
   const a=pose.sample(face,group[0])
   for(const i of group)if(a.distanceTo(pose.sample(face,i))>.001)throw Error('Split opening boundary')
 }
 const views=[{name:'directed',m:directed}]
 for(const [yaw,pitch] of [[90,0],[75,0],[105,0],[90,25],[90,-25],[45,0],[135,0]]){
  const a=yaw*Math.PI/180,e=pitch*Math.PI/180
  const target=new T.Vector3(-.008,1.556,-.014).applyMatrix4(headFrame)
  const offset=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).transformDirection(headFrame)
  camera.position.copy(target).addScaledVector(offset,.73)
  camera.up.set(0,1,0).transformDirection(headFrame)
  camera.fov=27
  camera.lookAt(target)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  views.push({name:yaw+':'+pitch,m:view(camera)})
 }
 data.push({f,views,sets,headFrame:headFrame.elements})
}
writeFileSync('poses.json',JSON.stringify({ring,data}))

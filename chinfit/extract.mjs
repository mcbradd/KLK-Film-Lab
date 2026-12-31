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

const mode=process.argv[2]
if(mode==='trial')assets.film=readFileSync('chin.glb')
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
   if(r<=80 && r<(dist.get(b)??Infinity)){dist.set(b,r);todo.push(b)}
 }
}
const patch=[...dist.keys()]
const index=face.geometry.attributes.skinIndex,weight=face.geometry.attributes.skinWeight

const w=ids.map(i=>[0,1,2,3].map(j=>[bones[index.getComponent(i,j)].name,weight.getComponent(i,j)]).filter(a=>a[1]>0))
console.log(chin,patch.length,weight.array.constructor.name)
if(!mode)writeFileSync('mesh.json',JSON.stringify({rest:rest.map(p=>p.toArray()),w,tri:Array.from(tri),patch,dist:[...dist]}))
const keys=['mixamorigHead','mixamorigNeck','FaceJaw','FaceSmirk']
const requested=mode?JSON.parse(readFileSync('ids.json')):[]
const pts=[]
const poses=[]
for(let t=0;t<=1440;t++){
 const {toRest,sample}=evalPose(t/4)
 if(mode)for(const i of requested)pts.push(...sample(face,i).toArray())
 poses.push(keys.map(name=>{
  const b=find(name)
  return toRest.clone().multiply(b.matrixWorld).multiply(face.skeleton.boneInverses[bones.indexOf(b)]).toArray()
 }))
}
if(mode)writeFileSync(mode+'.bin',Buffer.from(new Float64Array(pts).buffer))
else writeFileSync('matrices.json',JSON.stringify(poses))

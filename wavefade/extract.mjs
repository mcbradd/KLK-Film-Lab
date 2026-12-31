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
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(28,16/9,.02,80)
const film=await createFilm({THREE:T,scene,camera,assets,renderer:{shadowMap:{}}})
const actor=scene.children[0]




const core=scene.getObjectByName("Flash | heart")
const flare=scene.getObjectByName("Nova | silk light rays")

const selected=[303,307,310,312,315]
const rows=[]
const v=(a)=>a.toArray()
for(let frame=279;frame<=340;frame++){
 const directed=film.sample(frame)
 film.afterCamera(frame,{camera,anchors:directed.anchors})
 const direct=flare.material.uniforms.backLight.value
 const sample=film.sample(frame,{fit:true})
 scene.updateMatrixWorld(true)
 const {anchors,target}=sample
 const offset=camera.position.clone().sub(target)
 const angles=[]
 for(let yaw=0;yaw<=360;yaw+=5){
  camera.position.copy(offset).applyAxisAngle(new T.Vector3(0,1,0),yaw*Math.PI/180).add(target)
  film.afterCamera(frame,{camera,anchors})
  angles.push([yaw,flare.material.uniforms.backLight.value,...v(camera.position)])
 }
 rows.push({frame,direct,angles,nova:flare.material.uniforms.nova.value,origin:v(core.position),head:v(anchors.head),heart:v(anchors.chest),hip:v(anchors.hips),target:v(target)})
 if(selected.includes(frame)){
  const meshes=[]
  scene.traverseVisible(n=>{
   if(!n.isMesh||!n.isSkinnedMesh)return
   n.skeleton.update()
   const pos=[]
   for(let i=0;i<n.geometry.attributes.position.count;i++)pos.push(...n.getVertexPosition(i,new T.Vector3()).applyMatrix4(n.matrixWorld).toArray())
   meshes.push({name:n.name,pos,tri:Array.from(n.geometry.index.array)})
  })
  writeFileSync('frame'+frame+'.json',JSON.stringify(meshes))
 }
}
writeFileSync('angles.json',JSON.stringify(rows))

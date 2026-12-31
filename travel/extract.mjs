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

const stage=scene.getObjectByName('Rift | fixed stars')
const positions=[]
const sizes=[]
const projections=[],cameras=[]
for(const frame of [36,42,54]){
 const sample=film.sample(frame)
 film.afterCamera(frame,{camera,anchors:sample.anchors,target:sample.target})
 scene.updateMatrixWorld(true)
 const projection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 projections.push(projection.elements)
 cameras.push(camera.position.toArray())
 const parts=[]
 actor.traverseVisible(n=>{
   if(!n.isSkinnedMesh)return
   n.skeleton.update()
   const pos=[]
   for(let i=0;i<n.geometry.attributes.position.count;i++)pos.push(...n.getVertexPosition(i,new T.Vector3()).applyMatrix4(n.matrixWorld).toArray())
   const bones=n.skeleton.bones
   const weights=[]
   for(let i=0;i<n.geometry.attributes.position.count;i++){
     const k=n.geometry.attributes.skinIndex
     const w=n.geometry.attributes.skinWeight
     weights.push(Array.from({length:4},(_,j)=>[bones[k.getComponent(i,j)].name,w.getComponent(i,j)]).filter(v=>v[1]>0))
   }
   parts.push({name:n.name,pos,weights,indices:Array.from(n.geometry.index.array)})
 })
 positions.push(parts)
 console.log(frame,parts.map(n=>[n.name,n.pos.length/3]))
}
writeFileSync('poses.json',JSON.stringify({positions,projections,cameras,stars:Array.from(stage.geometry.attributes.xyz.array.slice(0,30))}))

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





const out=[]
for(const f of [298,303,306,308,310,312,314,316,318,320,322]){
 const directed=film.sample(f)
 scene.updateMatrixWorld(true)
 film.afterCamera(f,{camera,anchors:directed.anchors})
 const objects=[]
 actor.traverse(n=>{
   if(!n.isMesh)return
   for(let p=n;p;p=p.parent)if(!p.visible)return
   n.skeleton?.update()
   const pos=[]
   for(let i=0;i<n.geometry.attributes.position.count;i++)
     pos.push(...n.getVertexPosition(i,new T.Vector3()).applyMatrix4(n.matrixWorld).toArray())
   objects.push({name:n.name,pos,tri:Array.from(n.geometry.index.array)})
 })
 const cameras=[]
 function save(name){
   const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   cameras.push({name,view:view.elements,eye:camera.position.toArray()})
 }
 save('direct')
 const fit=film.sample(f,{fit:true})
 const offset=camera.position.clone().sub(fit.target)
 const base=camera.clone()
 for(const [yaw,pitch] of [[0,0],[45,0],[90,0],[135,0],[180,0],[225,0],[270,0],[315,0],[0,40],[90,40],[180,40],[270,40],[0,-40],[90,-40],[180,-40],[270,-40]]){
  camera.copy(base)
  const d=new T.Vector3().setFromSphericalCoords(offset.length(),(90-pitch)*Math.PI/180,yaw*Math.PI/180)
  camera.position.copy(fit.target).add(d)
  camera.lookAt(fit.target)
  camera.updateMatrixWorld(true)
  save(yaw+':'+pitch)
 }
 const anchor=directed.anchors
 const middle=anchor.hips.clone().lerp(anchor.chest,.52)
 const centers=[middle.toArray(),middle.clone().add(new T.Vector3(0,0,-.25)).toArray(),fit.target.toArray()]
 const frame={f,centers,objects,cameras,anchors:[anchor.head.clone().add(new T.Vector3(0,.07,0)).toArray(),anchor.chest.toArray(),anchor.hips.toArray()],nova:scene.getObjectByName('Nova | silk light rays').material.uniforms.nova.value}
 writeFileSync('pose'+f+'.json',JSON.stringify(frame))
 if(f===310)console.log(centers,objects.map(o=>o.name))
}

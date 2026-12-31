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

const V=(...args)=>new T.Vector3(...args)
film.sample(36)
const anchor=camera.position.clone()
const shader=stage.material.vertexShader
const needle='gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);'
if(shader.split(needle).length!==2)throw Error('Unexpected projection')
const patched=shader.replace(needle,'gl_Position=projectionMatrix*viewMatrix*vec4(p+step(.5,star.w)*(cameraPosition-skyAnchor),1.);').replace('void main(){','uniform vec3 skyAnchor; void main(){')
const trial=stage.material.clone()
trial.vertexShader=patched
trial.uniforms.skyAnchor={value:anchor}
const xyz=stage.geometry.attributes.xyz
const stars=stage.geometry.attributes.star
const positions=Array.from({length:xyz.count},(_,i)=>V().fromBufferAttribute(xyz,i))
const rows=[]
const actual=(v)=>v.clone().project(camera)
const shifted=(v)=>v.clone().sub(anchor).applyMatrix3(new T.Matrix3().setFromMatrix4(camera.matrixWorldInverse)).applyMatrix4(camera.projectionMatrix)
function sample(frame,yaw=null,tilt=0){
 const state=film.sample(frame,{fit:yaw!==null})
 if(yaw!==null){
   const d=camera.position.distanceTo(state.target)
   const a=yaw*Math.PI/180,b=tilt*Math.PI/180
   camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(d).add(state.target)
   camera.lookAt(state.target)
 }
 camera.updateMatrixWorld(true)
 const p=positions[0].clone()
 if(frame<9)p.addScaledVector(V(1.4,-2.8,0),1-(frame/9)**2*(3-2*frame/9))
 const orig=actual(p),fixed=shifted(p)
 const front=v=>v.z>=-1&&v.z<=1&&Math.abs(v.x)<=1&&Math.abs(v.y)<=1
 let count=0,native=0,far=0,near=0,featured=0,originalFeatured=0,onlyFeatured=0
 let worst=0
 for(const [i,pos] of positions.entries()){
   const a=actual(pos),b=shifted(pos)
   native+=+front(a);count+=+front(b)
   const featuredStar=stars.getW(i)>.5
   if(featuredStar){featured+=+front(b);originalFeatured+=+front(a)}
   onlyFeatured+=+(featuredStar?front(b):front(a))
   if(Math.abs(b.x)<=1&&Math.abs(b.y)<=1){
     if(b.z>1)far++
     if(b.z< -1)near++
   }
   if(frame===36&&yaw===null&&front(a))worst=Math.max(worst,a.distanceTo(b))
 }
 const px=v=>[640+640*v.x,360-360*v.y]
 const rot=new T.Matrix3().setFromMatrix4(camera.matrixWorldInverse)
 const control=p.clone().sub(anchor).applyMatrix3(rot)
 const translated=control.clone().applyMatrix4(camera.projectionMatrix)
 if(translated.distanceTo(fixed)>1e-10)throw Error('Rotation discrepancy')
 const old=camera.position.clone()
 camera.position.add(V(.24,-.35,.74))
 camera.updateMatrixWorld(true)
 const moved=shifted(p)
 camera.position.copy(old)
 camera.updateMatrixWorld(true)
 return {frame,yaw,tilt,original:px(orig),corrected:px(fixed),native,count,near,far,worst,featured,originalFeatured,onlyFeatured,translationError:fixed.distanceTo(moved),visible:front(fixed),fov:camera.fov}
}
for(let f=0;f<=360;f++)rows.push(sample(f))
for(const f of [36,42,54,298,310])for(const tilt of [-30,0,30])for(let a=0;a<=360;a+=5)rows.push(sample(f,a,tilt))
writeFileSync('featured.json',JSON.stringify({rows}))

console.log('samples',rows.length,'anchor',anchor.toArray())
const footprints={}
for(const frame of [36,42,54]){
 film.sample(frame)
 const f=[]
 for(let i=0;i<10;i++){
  const pos=positions[i]
  const direction=pos.clone().sub(V(0,1,0)).normalize()
  const side=V(0,1,0).cross(direction).normalize()
  const vertical=direction.clone().cross(side)
  const radius=stars.getX(i)*1.11
  const corners=[]
  for(const x of [-1,1])for(const y of [-1,1]){
   const pt=pos.clone().addScaledVector(side,x*radius).addScaledVector(vertical,y*radius*1.28)
   corners.push([actual(pt),shifted(pt)].map(p=>[640+640*p.x,360-360*p.y]))
  }
  f.push(corners)
 }
 footprints[frame]=f
}
writeFileSync('footprints.json',JSON.stringify(footprints))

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
const stageTrial=stageSource.replace('4.51*nova*attenuation','4.51*nova')
if(stageTrial===stageSource)throw Error('Missing emitter')
const {createFilm:makeTrial}=await import('data:text/javascript;base64,'+Buffer.from('import {GLTFLoader} from "'+loaderURL+'"\n'+actorModule.replace(stageSource,stageTrial)).toString('base64'))
const trialScene=new T.Scene()
const trialCam=new T.PerspectiveCamera(28,16/9,.02,80)
const second=await makeTrial({THREE:T,scene:trialScene,camera:trialCam,assets,renderer:{shadowMap:{}}})
const fixed=trialScene.getObjectByName('Flash | heart')

const body=actor.getObjectByName("Final_|_Tripo_1")
const pose=(f,fit=false)=>{
 const sample=film.sample(f,{fit,effects:true,look:'auto'})
 scene.updateMatrixWorld(true)
 return sample
}
const y=new T.Vector3(0,1,0)
const cam=camera.clone()
function apply(frame,anchors,c){
 film.afterCamera(frame,{camera:c,anchors,effects:true})
 return {I:core.intensity,attenuation:flare.material.uniforms.backLight.value,
     center:core.position.toArray(),nova:flare.material.uniforms.nova.value}
}
const rows=[]
for(let f=279;f<=340;f++){
 const direct=pose(f)
 const original=apply(f,direct.anchors,camera)

 const fit=pose(f,true)
 const offset=camera.position.clone().sub(fit.target)
 const lightOrigin=core.position.clone()
 const V=[]
 if([298,310,312,319].includes(f)){
  const tri=body.geometry.index.array
  const points=Array.from({length:body.geometry.attributes.position.count},(_,i)=>body.getVertexPosition(i,new T.Vector3()).applyMatrix4(body.matrixWorld))
  for(let i=0;i<tri.length;i+=3){
   const a=points[tri[i]],b=points[tri[i+1]],c=points[tri[i+2]]
   const mid=a.clone().add(b).add(c).multiplyScalar(1/3)
   const norm=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
   const ray=lightOrigin.clone().sub(mid)
   const distance=ray.length()
   const attenuation=Math.pow(Math.max(0,1-(distance/3)**4),2)/Math.max(distance**2,.01)
   const cosine=Math.max(0,ray.normalize().dot(norm))
   if(cosine>0)V.push(attenuation*cosine)
  }
 }
 const angles=[]
 for(let yaw=0;yaw<=360;yaw+=5){
  cam.position.copy(offset).applyAxisAngle(y,yaw*Math.PI/180).add(fit.target)
  const a=apply(f,fit.anchors,cam)
  second.afterCamera(f,{camera:cam,anchors:fit.anchors})
  if(trialScene.getObjectByName("Nova | silk light rays").material.uniforms.backLight.value!==a.attenuation)throw Error("Lost protective fade")
  if(a.center.some((v,j)=>Math.abs(v-original.center[j])>1e-10))throw Error('Moving light position')
  if(Math.abs(fixed.intensity-original.I)>1e-10)throw Error('Directed mismatch')
  const diff=Math.abs(a.I-fixed.intensity)
  const values=V.map(v=>v*diff).sort((a,b)=>a-b)
  angles.push({yaw,intensity:a.I,fixed:fixed.intensity,attenuation:a.attenuation,
    deltaP95:values.length?values[Math.ceil(values.length*.95)-1]:null})
 }
 rows.push({frame:f,nova:original.nova,directed:original.I,angles})
}
let directedError=0
let minBack=1
for(let f=0;f<=360;f++){
 const direct=pose(f)
 const original=apply(f,direct.anchors,camera)
 second.afterCamera(f,{camera,anchors:direct.anchors})
 directedError=Math.max(directedError,Math.abs(fixed.intensity-original.I))
 if(original.nova>0)minBack=Math.min(minBack,original.attenuation)
}
const sky=scene.getObjectByName('Void | etched light')
const dome=sky.geometry.parameters.radius
let maximum=0
let frame=0
for(let f=0;f<=360;f++){
 const sample=pose(f,true)
 const far=camera.position.distanceTo(sample.target)/.35+sample.target.distanceTo(new T.Vector3(0,1,0))
 if(far>maximum){maximum=far;frame=f}
}
writeFileSync('trace.json',JSON.stringify({rows,dome,maximum,frame,directedError,minBack},null,2))

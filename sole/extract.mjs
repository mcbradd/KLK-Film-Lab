import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=process.env.FILM_ROOT||resolve(import.meta.dirname,'../..')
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
const source=readFileSync(resolve(root,'.dcc/movie/r09/film.js'),'utf8')
const hashes={actorSHA:sha(assets.film),wingSHA:sha(assets.wings),sourceSHA:sha(source)}
if(hashes.actorSHA!=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'||
   hashes.wingSHA!=='a87c44bf13669a20513d525e5a77050a57a1d3110448f83a494c9f60fd5f89b8'||
   hashes.sourceSHA!=='1f77344cdb3205e4ee753cfb0f4432d9b614e74c7ce143d7d679cf5274773955')
  throw Error('Unexpected revision 09 inputs')
const stageSource=readFileSync(resolve(root,'.dcc/movie/r09/stage/stage.js'),'utf8')
const bladeSource=readFileSync(resolve(root,'.dcc/movie/r09/blade/mount.js'),'utf8')
const lightSource=readFileSync(resolve(root,'.dcc/movie/r09/portrait-light.js'),'utf8')
const actorModule=[stageSource,bladeSource,lightSource,source.slice(source.indexOf('export async'))].join('\n')
  .replace('const loader=new GLTFLoader()', 'const loader=new GLTFLoader().register(()=>({name:"geometry-only",loadTexture:()=>Promise.resolve(new T.Texture())}))')
const {createFilm}=await import('data:text/javascript;base64,'+Buffer.from('import {GLTFLoader} from "'+loaderURL+'"\n'+actorModule).toString('base64'))
const times=[]
const originalSetTime=T.AnimationMixer.prototype.setTime
T.AnimationMixer.prototype.setTime=function(time){
  times.push(time)
  return originalSetTime.call(this,time)
}
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(28,16/9,.02,80)
const film=await createFilm({THREE:T,scene,camera,assets,renderer:{shadowMap:{}}})
const actor=scene.children[0],socket=scene.children[1]

const stage=scene.getObjectByName('Transformation | spatial stage')
const silhouettes=[]
actor.traverse(o=>{
 if(!o.isSkinnedMesh||!o.name.endsWith('Tripo_1'))return
 const {skinIndex,skinWeight}=o.geometry.attributes
 const sides=['Left','Right'].map(side=>{
    const vertices=[]
    for(let i=0;i<skinIndex.count;i++){
      let weight=0
      for(let j=0;j<4;j++)if(o.skeleton.bones[skinIndex.getComponent(i,j)].name.includes(side+'Foot')||
          o.skeleton.bones[skinIndex.getComponent(i,j)].name.includes(side+'Toe'))weight+=skinWeight.getComponent(i,j)
      if(weight>.5)vertices.push(i)
    }
    return vertices
 })
 silhouettes.push({o,sides})
})

const motion=JSON.parse(assets.motion.toString('utf8'))
const round=n=>+n.toFixed(4)
const rows=[]
const cameraProbe=new T.PerspectiveCamera(35,16/9,.02,80)
cameraProbe.position.set(1.3,.12,1.7)
cameraProbe.lookAt(0,.12,0)
cameraProbe.updateProjectionMatrix()
cameraProbe.updateMatrixWorld(true)
const screen=p=>{const v=p.clone().project(cameraProbe);return [v.x*960,v.y*540]}
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const visibleMeshes=[]
scene.traverse(o=>{if(o.isMesh&&o.receiveShadow)visibleMeshes.push(o.name)})
const shaderBodies=stage.children.filter(o=>o.material?.isShaderMaterial)
const bodyReads=shaderBodies.filter(o=>[o.material.vertexShader,o.material.fragmentShader]
  .some(text=>/ankle[LR]/.test(text.replace(/uniform vec3 crown[^;]+;/g,'')))).map(o=>o.name)
const receivers=stage.children.filter(o=>o.receiveShadow).map(o=>o.name)
const light=stage.getObjectByName('Softbox | portrait')
const direction=light.position.clone().sub(light.target.position).normalize()

let maxAnkleError=0
for(let tick=0;tick<=1440;tick++){
  const frame=tick/4
  times.length=0
  const q=film.sample(frame)
  if(times[0]!==((frame+1)/24))throw Error('Actor clock mismatch')
  film.afterCamera(frame,{camera})
  const visible=silhouettes.filter(s=>s.o.visible)
  if(visible.length!==1)throw Error('Unexpected visible body')
  const {o,sides}=visible[0]
  const data=sides.map((ids,i)=>{
    const side=i?'right':'left'
    const ankle=q.anchors[side+'Foot']
    const uniform=shaderBodies[0].material.uniforms[i?'ankleR':'ankleL'].value
    maxAnkleError=Math.max(maxAnkleError,ankle.distanceTo(uniform))
    const pts=ids.map(k=>o.getVertexPosition(k,new T.Vector3()).applyMatrix4(o.matrixWorld))
    const min=pts.reduce((a,b)=>a.y<b.y?a:b)
    const lower=pts.filter(v=>v.y-min.y<=.005)
    const centroid=lower.reduce((a,b)=>a.add(b),new T.Vector3()).divideScalar(lower.length)
    const support=motion.frames[Math.floor(frame)][side+'Foot'][2]
    const next=motion.frames[Math.min(360,Math.ceil(frame))][side+'Foot'][2]
    const lift=T.MathUtils.lerp(support,next,frame%1)
    const ground=min.clone();ground.y=0
    const pixel=screen(min),plane=screen(ground)
    const shadow=min.clone().addScaledVector(direction,-min.y/direction.y)
    const radius=Math.max(...lower.map(p=>horizontal(p,ankle)))
    return [round(min.y*1000),round(lift*1000),round(horizontal(min,ankle)*1000),
      round(horizontal(centroid,ankle)*1000),round(radius*1000),
      round(Math.abs(pixel[1]-plane[1])),round(horizontal(min,shadow)*1000),lower.length]
  })
  rows.push([frame,q.info.costume,...data])
}
const evidence={...hashes,three:T.REVISION,stageSHA:sha(stageSource),motionSHA:sha(assets.motion),
  stageObjects:stage.children.length,stageMeshes:shaderBodies.length,bodyReads,receivers,visibleMeshes:visibleMeshes.length,maxAnkleError,
  direction:direction.toArray(),probe:{eye:cameraProbe.position.toArray(),fov:35,viewport:[1920,1080]},
  counts:silhouettes.map(({o,sides})=>[o.name,...sides.map(v=>v.length)]),rows}
writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(evidence)+'\n')

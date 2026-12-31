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
const source=readFileSync(resolve(root,'.dcc/movie/r09/film.js'),'utf8')
const hashes={actorSHA:sha(assets.film),wingSHA:sha(assets.wings),sourceSHA:sha(source)}
if(hashes.actorSHA!=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'||
   hashes.wingSHA!=='a87c44bf13669a20513d525e5a77050a57a1d3110448f83a494c9f60fd5f89b8'||
   hashes.sourceSHA!=='1f77344cdb3205e4ee753cfb0f4432d9b614e74c7ce143d7d679cf5274773955')
  throw Error('Unexpected revision 09 inputs')
const stageSource=readFileSync(resolve(root,'.dcc/movie/r09/stage/stage.js'),'utf8')
const bladeSource=readFileSync(resolve(root,'.dcc/movie/r09/blade/mount.js'),'utf8')
const lightSource=readFileSync(resolve(root,'.dcc/movie/r09/portrait-light.js'),'utf8')
if(process.argv[2])assets.film=readFileSync(process.argv[2])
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


const skin=actor.getObjectByName('Shared_|_Gaze')
const {position,skinIndex,skinWeight}=skin.geometry.attributes
const bonds=skin.skeleton.bones.map(b=>b.name)
const head=skin.skeleton.bones.findIndex(b=>b.name.endsWith('Head'))
const points=['FaceGazeR','FaceGazeL'].map((name,j)=>{
 const center=[[-42.68,1535.77],[23.18,1537.37]][j]
 const pts=[]
 for(let i=0;i<position.count;i++){
  const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(skin.bindMatrix)
  if(Math.hypot(p.x*1000-center[0],p.y*1000-center[1])>2.34)continue
  for(let k=0;k<4;k++)if(bonds[skinIndex.getComponent(i,k)]===name&&skinWeight.getComponent(i,k)===1)pts.push({i,p})
 }
 if(!pts.length)throw Error('Missing pupil region')
 return pts
})
const rows=[]
const timesToTest=Array.from({length:2881},(_,i)=>i/8)
const trace=JSON.parse(readFileSync('trace.json','utf8'))
if(trace.sha!==sha(Buffer.from(html)))throw Error('Viewer mismatch')
for(const run of trace.runs)for(const r of run.rows)timesToTest.push(Math.min(360,r[3]))
for(const f of timesToTest){
 film.sample(f)
 scene.updateMatrixWorld(true)
 skin.skeleton.update()
 const inv=new T.Matrix4().fromArray(skin.skeleton.boneMatrices,head*16).invert()
 const result=points.map(pts=>{
  const v=pts.map(({i,p})=>skin.getVertexPosition(i,new T.Vector3()).applyMatrix4(skin.matrixWorld).applyMatrix4(inv).sub(p).multiplyScalar(1000))
  const avg=v.reduce((a,p)=>a.add(p),new T.Vector3()).divideScalar(v.length)
  return [...avg.toArray(),Math.max(...v.map(p=>p.distanceTo(avg)))]
 })
 rows.push([f,...result])
}
writeFileSync(process.argv[2]?'cubic.json':'movement.json',JSON.stringify({hashes,counts:points.map(p=>p.length),rows}))
console.log(points.map(p=>p.length),rows[0],rows.at(-1))

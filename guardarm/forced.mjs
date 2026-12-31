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
const original=assets.film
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
async function setup(filmAsset,gate=false){
assets.film=filmAsset
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(28,16/9,.02,80)
const film=await createFilm({THREE:T,scene,camera,assets,renderer:{shadowMap:{}}})
const actor=scene.children[0],socket=scene.children[1]



const skin=actor.getObjectByName('Final_|_Tripo_1')
if(gate){
 const originalSample=film.sample
 film.sample=(frame,options)=>{
   const sample=originalSample(frame,options)
   if(frame<298)skin.morphTargetInfluences.fill(0)
   return sample
 }
}
return {scene,camera,film,skin}
}
const baseline=await setup(original)
const guarded=await setup(readFileSync('guard.glb'))
const strict=await setup(readFileSync('guard.glb'),true)
const frames=[0,7,101,291,297.99,297.999,297.99999,297.999969482421875,297.99999237060547,297.999999,298,300,7,298,0]
const ids=[5745,5747,6016,6026,6027,6028,6029]
const V=()=>new T.Vector3()
function pose(view,frame){
 const {film,scene,camera,skin}=view
 times.length=0
 const sample=film.sample(frame,{look:'Final'})
 if(sample.info.costume!=='Final'||!skin.visible||times[0]!==((frame+1)/24))throw Error('Unexpected sample')

 film.afterCamera(frame,{camera,anchors:sample.anchors,target:sample.target})
 scene.updateMatrixWorld(true)
 skin.skeleton.update()
 const weights=skin.morphTargetInfluences?.slice()??[]
 const pos=Array.from({length:skin.geometry.attributes.position.count},(_,i)=>skin.getVertexPosition(i,V()).applyMatrix4(skin.matrixWorld))
 return {weights,pos}
}
const rows=[]
for(const frame of frames){
 const original=pose(baseline,frame)
 const plain=pose(guarded,frame)
 const gated=pose(strict,frame)
 const compare=sample=>Math.max(...sample.pos.map((v,i)=>v.distanceTo(original.pos[i])*1000))
 const row={frame,plainMM:compare(plain),gatedMM:compare(gated),peakWeight:Math.max(...plain.weights.map(Math.abs)),gatedWeight:Math.max(...gated.weights.map(Math.abs))}
 rows.push(row)
 console.log(row)
}
writeFileSync('forced.json',JSON.stringify(rows,null,2))
const out=[]
for(let k=0;k<513;k++){
 const frame=298+k/256
 const state=pose(strict,frame)
 for(const i of ids)out.push(...state.pos[i].toArray())
}
writeFileSync('guarded.bin',Buffer.from(new Float64Array(out).buffer))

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
console.log(bonds.filter(n=>n.startsWith('Face')),position.count,skin.geometry.index.count,skin.geometry.groups,skin.morphTargetInfluences)
const weights=Array.from({length:position.count},(_,i)=>Array.from({length:4},(_,j)=>[bonds[skinIndex.getComponent(i,j)],skinWeight.getComponent(i,j)]).filter(x=>x[1]>0))
const p=Array.from({length:position.count},(_,i)=>new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(skin.bindMatrix).toArray())
const tri=Array.from(skin.geometry.index.array)
const out=[],frames=[]
const head=skin.skeleton.bones.find(b=>b.name.endsWith('Head'))
for(let f=0;f<=360;f++){
 times.length=0
 const sample=film.sample(f)
 if(times[0]!==((f+1)/24))throw Error('Clock mismatch')
 scene.updateMatrixWorld(true)
 skin.skeleton.update()
 const toRest=new T.Matrix4().fromArray(skin.skeleton.boneMatrices,skin.skeleton.bones.indexOf(head)*16).invert()
 const joints=Object.fromEntries(skin.skeleton.bones.filter(b=>b.name.startsWith('Face')).map(b=>[b.name,b.position.toArray()]))
 out.push(joints)
 if([10,48,63].includes(f)){
   const pos=[]
   for(let i=0;i<position.count;i++)pos.push(...skin.getVertexPosition(i,new T.Vector3()).applyMatrix4(skin.matrixWorld).applyMatrix4(toRest).toArray())
   const blockers=[]
   for(const label of ['Shared_|_Tripo_portrait','Shared_|_Strands']){
    const n=actor.getObjectByName(label)
    n.skeleton.update()
    const points=[]
    for(let i=0;i<n.geometry.attributes.position.count;i++)points.push(...n.getVertexPosition(i,new T.Vector3()).applyMatrix4(n.matrixWorld).applyMatrix4(toRest).toArray())
    const weights=Array.from({length:n.geometry.attributes.position.count},(_,i)=>Array.from({length:4},(_,j)=>[bonds[n.geometry.attributes.skinIndex.getComponent(i,j)],n.geometry.attributes.skinWeight.getComponent(i,j)]).filter(x=>x[1]>0))
    blockers.push({label,points,weights,indices:Array.from(n.geometry.index.array)})
   }
   frames.push({f,pos,blockers})
 }
}
writeFileSync('head.json',JSON.stringify({weights,p,tri,out,frames}))

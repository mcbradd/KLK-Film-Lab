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

const stage=scene.getObjectByName('Transformation | spatial stage')

const V=()=>new T.Vector3()
const Q=()=>new T.Quaternion()
const matrix=new T.Matrix4()
const frames=[0,13.5,37.5,100.9375,101,155,169,265,298,305,360]
const rows=[]
for(const frame of frames){
  times.length=0
  const q=film.sample(frame)
  if(times[0]!==((frame+1)/24)||q.info.wings&&times[1]!==frame/24)throw Error('Clock mismatch')
  const skin=actor.getObjectByName(q.info.costume+'_|_Tripo_1')
  if(!skin?.visible||!skin.isSkinnedMesh)throw Error('Unexpected body')
  skin.skeleton.update()
  const {skinIndex,skinWeight,position}=skin.geometry.attributes
  const records=[]
  for(let i=0;i<skin.skeleton.bones.length;i++){
    matrix.fromArray(skin.skeleton.boneMatrices,i*16)
    const qr=Q().setFromRotationMatrix(matrix).normalize()
    const t=V().setFromMatrixPosition(matrix)
    const qd=new T.Quaternion(t.x,t.y,t.z,0).multiply(qr)
    const cols=[0,1,2].map(k=>V().setFromMatrixColumn(matrix,k))
    const rigid=Math.max(...cols.flatMap((a,j)=>cols.map((b,k)=>Math.abs(a.dot(b)-(j===k?1:0)))))
    records.push({qr,qd,rigid})
  }
  const pivot=skin.skeleton.bones.find(b=>b.name.endsWith('LeftForeArm')).getWorldPosition(V())
  let peak=0,hand=0,elbow=0,total=0,nearby=0,handCount=0,rigid=0
  for(let i=0;i<position.count;i++){
    const p=V().fromBufferAttribute(position,i).applyMatrix4(skin.bindMatrix)
    const ref=skin.getVertexPosition(i,V()).applyMatrix4(skin.matrixWorld)
    const real=[0,0,0,0],dual=[0,0,0,0]
    let first=null,hasHand=false
    for(let j=0;j<4;j++){
      const wt=skinWeight.getComponent(i,j)
      if(wt===0)continue
      const k=skinIndex.getComponent(i,j)
      const {qr,qd,rigid:error}=records[k]
      rigid=Math.max(rigid,error)
      first??=qr
      const sign=first.dot(qr)<0?-1:1
      const r=qr.toArray(),d=qd.toArray()
      for(let t=0;t<4;t++){
        real[t]+=r[t]*wt*sign
        dual[t]+=d[t]*wt*sign
      }
      hasHand||=skin.skeleton.bones[k].name.includes('LeftHand')
    }
    const norm=Math.hypot(...real)
    const qr=Q().fromArray(real.map(n=>n/norm))
    const qd=Q().fromArray(dual.map(n=>n/norm)).multiply(qr.clone().conjugate())
    const changed=p.applyQuaternion(qr).add(V().set(qd.x,qd.y,qd.z))
      .applyMatrix4(skin.bindMatrixInverse).applyMatrix4(skin.matrixWorld)
    const mm=ref.distanceTo(changed)*1000
    peak=Math.max(peak,mm)
    if(hasHand){hand=Math.max(hand,mm);handCount++}
    if(ref.distanceTo(pivot)<.045){elbow=Math.max(elbow,mm);nearby++}
    total+=mm
  }
  if(rigid>1e-5||!nearby||!handCount)throw Error('Invalid bone or region')
  rows.push([frame,q.info.costume,position.count,peak,hand,elbow,total/position.count,nearby,handCount,rigid])
}
const data={...hashes,three:T.REVISION,rows}
writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(data)+'\n')

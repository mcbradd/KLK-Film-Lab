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

const round=x=>+x.toFixed(6)
const cache=new Map()
function patch(n){
  if(cache.has(n))return cache.get(n)
  const {position,skinIndex,skinWeight}=n.geometry.attributes
  const k=n.skeleton.bones.findIndex(b=>b.name.endsWith('LeftForeArm'))
  const joint=V().setFromMatrixPosition(n.skeleton.boneInverses[k].clone().invert())
  const rest=Array.from({length:position.count},(_,i)=>V().fromBufferAttribute(position,i).applyMatrix4(n.bindMatrix))
  const faces=[],edges=new Map(),ids=new Set()
  const tri=n.geometry.index.array
  const cross=(x,[a,b,c])=>V().subVectors(x[b],x[a]).cross(V().subVectors(x[c],x[a]))
  for(let i=0;i<tri.length;i+=3){
    const f=Array.from(tri.subarray(i,i+3))
    if(f.some(j=>rest[j].distanceTo(joint)<.045)){
      const ref=cross(rest,f)
      if(ref.length()>1e-12){
        faces.push({f,ref:ref.normalize()})
        f.forEach(j=>ids.add(j))
      }
    }
    for(let t=0;t<3;t++){
      const a=f[t],b=f[(t+1)%3],key=Math.min(a,b)+':'+Math.max(a,b)
      if(edges.has(key)||V().addVectors(rest[a],rest[b]).multiplyScalar(.5).distanceTo(joint)>=.045)continue
      const mm=rest[a].distanceTo(rest[b])*1000
      if(mm>1e-8){edges.set(key,{a,b,mm});ids.add(a);ids.add(b)}
    }
  }
  const data={n,faces,edges:[...edges.values()],ids,cross,skinIndex,skinWeight}
  cache.set(n,data)
  return data
}
const frames=[...Array.from({length:361},(_,i)=>i),100.9375,101.0625,154.9375,155.0625,297.9375,298.0625].sort((a,b)=>a-b)
const rows=[],patches={}
for(const frame of frames){
  times.length=0
  const {info}=film.sample(frame)
  if(times[0]!==((frame+1)/24)||info.wings&&times[1]!==frame/24)throw Error('Clock mismatch')
  const look=info.costume
  const active=[]
  actor.traverseVisible(n=>{if(n.isSkinnedMesh&&patch(n).ids.size)active.push(patch(n))})
  const all=[],long=[],cos=[],body=[],bodyCos=[]
  patches[look]??=active.map(({n,faces,edges})=>({part:n.name.split('_|_')[1],faces:faces.length,edges:edges.length,long:edges.filter(e=>e.mm>=1).length,minMM:round(Math.min(...edges.map(e=>e.mm)))}))
  for(const {n,faces,edges,ids,cross,skinIndex,skinWeight} of active){
    n.skeleton.update()
    const bones=n.skeleton.bones.map((_,i)=>Q().setFromRotationMatrix(new T.Matrix4().fromArray(n.skeleton.boneMatrices,i*16)).normalize())
    const x=[],rot=[]
    for(const i of ids){
      x[i]=n.getVertexPosition(i,V()).applyMatrix4(n.matrixWorld)
      const sum=[0,0,0,0]
      let first=null
      for(let j=0;j<4;j++){
        const wt=skinWeight.getComponent(i,j)
        if(!wt)continue
        const q=bones[skinIndex.getComponent(i,j)]
        first??=q
        const sign=first.dot(q)<0?-1:1
        q.toArray().forEach((v,t)=>sum[t]+=v*wt*sign)
      }
      rot[i]=Q().fromArray(sum).normalize()
    }
    for(const {a,b,mm} of edges){
      const strain=100*Math.abs(x[a].distanceTo(x[b])*1000/mm-1)
      all.push(strain)
      if(n.name.endsWith("Tripo_1"))body.push(strain)
      if(mm>=1)long.push(strain)
    }
    for(const {f,ref} of faces){
      const expected=V()
      for(const i of f)expected.add(ref.clone().applyQuaternion(rot[i]))
      const c=cross(x,f).normalize().dot(expected.normalize())
      cos.push(c)
      if(n.name.endsWith("Tripo_1"))bodyCos.push(c)
    }
  }
  const stats=a=>{
    a.sort((a,b)=>a-b)
    const k=(a.length-1)*.95
    return [round(a[Math.floor(k)]+(k%1)*(a[Math.ceil(k)]-a[Math.floor(k)])),round(a.at(-1))]
  }
  rows.push([frame,look,+info.wings,...stats(all),...stats(long),cos.filter(v=>v<0).length,round(Math.min(...cos)),...stats(body),bodyCos.filter(v=>v<0).length,round(Math.min(...bodyCos))])
}
console.log(patches)
writeFileSync(new URL('./samples.mjs',import.meta.url),'export default '+JSON.stringify({hashes,patches,rows})+'\n')

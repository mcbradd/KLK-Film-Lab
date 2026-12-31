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

for(const frame of [291,298,299]){
  times.length=0
  const sample=film.sample(frame)
  const {info}=sample
  film.afterCamera(frame,{camera,anchors:sample.anchors,target:sample.target})
  scene.updateMatrixWorld(true)
  if(times[0]!==((frame+1)/24)||info.wings&&times[1]!==frame/24)throw Error('Clock mismatch')
  const mesh=[]
  let target=null
  scene.traverseVisible(n=>{
    if(!n.isMesh)return
    const mats=[].concat(n.material)
    if(mats.every(m=>m.transparent||!m.depthWrite||!m.visible))return
    if(mats.some(m=>m.transparent||!m.depthWrite||!m.visible||m.side!==T.DoubleSide||m.alphaTest))throw Error('Material mismatch')
    if(n.isInstancedMesh)throw Error('Instanced blocker')
    n.skeleton?.update()
    const positions=[]
    for(let i=0;i<n.geometry.attributes.position.count;i++)positions.push(...n.getVertexPosition(i,V()).applyMatrix4(n.matrixWorld).toArray())
    const indices=Array.from(n.geometry.index.array)
    const body=n.name.endsWith('Tripo_1')
    const kind=body?'body':n.name.startsWith('Shared_')?'head':'socket'
    mesh.push({kind,positions,indices})
    if(!body)return
    const {faces,edges,ids,cross,skinIndex,skinWeight}=patch(n)
    const bones=n.skeleton.bones.map((_,i)=>Q().setFromRotationMatrix(new T.Matrix4().fromArray(n.skeleton.boneMatrices,i*16)).normalize())
    const x=[],rot=[]
    for(const i of ids){
      x[i]=V().fromArray(positions,3*i)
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
    const measures=edges.map(({a,b,mm})=>({a,b,mm,strain:100*Math.abs(x[a].distanceTo(x[b])*1000/mm-1)}))
    const normals=faces.map(({f,ref})=>{
      const expected=V()
      for(const i of f)expected.add(ref.clone().applyQuaternion(rot[i]))
      const normal=cross(x,f)
      return {f,area:normal.length()*500000,cos:normal.normalize().dot(expected.normalize())}
    })
    target={measures,normals}
  })
  const projection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  writeFileSync('frame-'+frame+'.json',JSON.stringify({info,mesh,target,projection:projection.elements,camera:camera.position.toArray()}))
  console.log(frame,mesh.map(m=>m.kind).reduce((a,b)=>({...a,[b]:(a[b]??0)+1}),{}),target.measures.length,target.normals.length)
}

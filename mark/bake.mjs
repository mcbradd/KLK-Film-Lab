import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=process.env.FILM_ROOT
const work=process.env.MARK_WORK
if(!work||!root)throw Error('Set FILM_ROOT and MARK_WORK')
mkdirSync(work,{recursive:true})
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
    const bone=o.skeleton.bones.find(b=>b.name.endsWith((i?'Right':'Left')+'ToeBase'))
    const toe=bone.getWorldPosition(new T.Vector3())
    const axis=toe.clone().sub(ankle).setY(0).normalize()
    if(axis.lengthSq()===0)throw Error('Missing foot direction')
    const weighted=new T.Vector3()
    let total=0
    for(const v of pts){
      const k=Math.exp(-Math.max(0,v.y-min.y)/.007)
      weighted.addScaledVector(v,k)
      total+=k
    }
    weighted.divideScalar(total)
    const center=centroid.clone().setY(min.y)
    const projected=ankle.clone().setY(min.y)
    return {frame,side,look:q.info.costume,lift:lift*1000,
      ankle:projected,sole:center,weighted:weighted.setY(min.y),axis,min,lower,pts}
  })
  rows.push(data)
}
const result={...hashes,three:T.REVISION,stageSHA:sha(stageSource),motionSHA:sha(assets.motion),maxAnkleError}

const lightDirs=[direction,stage.getObjectByName('Rim | pink').position.clone().normalize(),
  new T.Vector3(.96,.15,-.22).normalize()]
const active=(lift)=>1-T.MathUtils.smoothstep(lift,3,27)
const damping=[1,4,6,4,1]
function smooth(i,side){
  const current=rows[i][side]
  const avg=new T.Vector3()
  let weight=0
  for(let k=-2;k<=2;k++){
    const sample=rows[i+k]?.[side]
    if(!sample||sample.look!==current.look)continue
    const x=sample.axis
    const sideAxis=new T.Vector3(-x.z,0,x.x)
    const difference=sample.weighted.clone().sub(sample.ankle)
    avg.x+=difference.dot(x)*damping[k+2]
    avg.z+=difference.dot(sideAxis)*damping[k+2]
    weight+=damping[k+2]
  }
  const x=current.axis
  return current.ankle.clone().addScaledVector(x,avg.x/weight)
    .addScaledVector(new T.Vector3(-x.z,0,x.x),avg.z/weight)
}
const radii=[.085,.045]
const samples=[]

const sideCount=32,depthCount=16
const stamps=[]
function depthPatch(r,center){
  const grid=new Float32Array(sideCount*depthCount)
  const sideAxis=new T.Vector3(-r.axis.z,0,r.axis.x)
  for(const point of r.pts){
    const delta=point.clone().sub(center)
    const x=(delta.dot(r.axis)/.085*.5+.5)*sideCount
    const y=(delta.dot(sideAxis)/.045*.5+.5)*depthCount
    const altitude=Math.max(0,point.y-r.min.y)
    const weight=1-T.MathUtils.smoothstep(altitude,.003,.035)
    if(weight<=0)continue
    for(let j=Math.max(0,Math.floor(y)-2);j<=Math.min(depthCount-1,Math.ceil(y)+2);j++){
      for(let k=Math.max(0,Math.floor(x)-2);k<=Math.min(sideCount-1,Math.ceil(x)+2);k++){
        const distance=(x-k-.5)**2+(y-j-.5)**2
        const n=k+j*sideCount
        grid[n]=Math.max(grid[n],weight*Math.exp(-distance*.30))
      }
    }
  }
  const blur=(input,vertical)=>{
    const result=new Float32Array(input.length)
    const weights=[1,4,6,4,1]
    for(let j=0;j<depthCount;j++)for(let i=0;i<sideCount;i++){
      for(let d=-2;d<=2;d++){
        const x=i+(vertical?0:d),y=j+(vertical?d:0)
        if(x>=0&&x<sideCount&&y>=0&&y<depthCount)result[i+j*sideCount]+=input[x+y*sideCount]*weights[d+2]/16
      }
    }
    return result
  }
  const filtered=blur(blur(grid,false),true)
  const peak=Math.max(...filtered)
  return Buffer.from(filtered.map(x=>Math.round(255*x/Math.max(.01,peak)))).toString('base64')
}
for(let i=0;i<rows.length;i++)for(let side=0;side<2;side++){
  const r=rows[i][side]
  const filtered=smooth(i,side)
  const guarded=filtered.clone().sub(r.min).clampLength(0,.028).add(r.min)
  const target=guarded.clone().lerp(filtered,.5)
  const residual=target.clone().sub(r.min)
  const oriented=r.axis
  const sideAxis=new T.Vector3(-oriented.z,0,oriented.x)
  const u=residual.dot(oriented),v=residual.dot(sideAxis)
  const factor=Math.max(1,Math.hypot(u/.066,v/.032))
  const supported=r.min.clone().addScaledVector(oriented,u/factor).addScaledVector(sideAxis,v/factor)
  const vector=p=>p.toArray().map(x=>+x.toFixed(7))
  const record=[r.frame,side,r.look,round(r.lift),vector(r.ankle),vector(supported),vector(r.axis),vector(r.min)]
  stamps.push([...record,active(r.lift)>0?depthPatch(r,supported):''])
}
const info={...result,rows:stamps,width:sideCount,height:depthCount}
writeFileSync(resolve(work,'contacts.json'),JSON.stringify(info))

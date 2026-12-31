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


const rows=[]
let width=720,height=720
let scale=300
const angles=Array.from({length:16},(_,i)=>i*22.5)
const rad=Math.PI/180
function gather(frame){
  times.length=0
  const q=film.sample(frame)
  if(times[0]!==((frame+1)/24))throw Error('Viewer actor timing mismatch')
  if(q.info.wings&&times[1]!==frame/24)throw Error('Viewer wing timing mismatch')
  const parts=[]
  const stats={actor:0,wings:0,blade:0}
  const roots=[['actor',actor],['wings',socket],['blade',scene.getObjectByName('Scissor Blade | mount')]]
  for(const [name,root] of roots){
    if(!root||!root.visible)continue
    root.updateMatrixWorld(true)
    root.traverseVisible(node=>{
      if(!node.isMesh)return
      const geometry=node.geometry
      if(!geometry.index)throw Error('Expected indexed geometry')
      const ids=geometry.index.array
      const points=new Float64Array(geometry.attributes.position.count*3)
      const v=new T.Vector3()
      for(let i=0;i<points.length/3;i++){
        node.getVertexPosition(i,v).applyMatrix4(node.matrixWorld)
        points[3*i]=v.x
        points[3*i+1]=v.y
        points[3*i+2]=v.z
      }
      stats[name]+=ids.length/3
      parts.push({name,points,ids})
    })
  }
  return {frame,look:q.info.costume,wings:q.info.wings,parts,stats}
}
function raster(data,degrees,tilt){
  const g=degrees*rad,e=tilt*rad
  const c=Math.cos(g),s=Math.sin(g),h=Math.cos(e),v=Math.sin(e)
  const mask=new Uint8Array(width*height)
  let minX=width,maxX=0,minY=height,maxY=0
  for(const {name,points,ids} of data.parts){
    const verts=new Float64Array(points.length/3*2)
    for(let i=0;i<points.length/3;i++){
      const x=points[i*3],y=points[i*3+1]-.9,z=points[i*3+2]
      const u=width/2+scale*(x*c-z*s)
      const w=height/2-scale*(y*h-v*(x*s+z*c))
      verts[i*2]=u;verts[i*2+1]=w
      minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,w);maxY=Math.max(maxY,w)
    }
    for(let k=0;k<ids.length;k+=3){
      const a=ids[k]*2,b=ids[k+1]*2,d=ids[k+2]*2
      const ax=verts[a],ay=verts[a+1],bx=verts[b],by=verts[b+1],cx=verts[d],cy=verts[d+1]
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)-.5))
      const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)-.5))
      const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
      if(area===0)continue
      const sign=area<0?-1:1
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const u=x+.5,w=y+.5
        if(sign*((bx-ax)*(w-ay)-(by-ay)*(u-ax))<0||
           sign*((cx-bx)*(w-by)-(cy-by)*(u-bx))<0||
           sign*((ax-cx)*(w-cy)-(ay-cy)*(u-cx))<0)continue
        mask[y*width+x]|=name==='actor'?1:name==='wings'?2:4
      }
    }
  }
  if(minX<0||minY<0||maxX>width||maxY>height)throw Error('Crop intersects geometry')
  return mask
}
function difference(a,b){
  let added=0,removed=0,overlap=0,before=0,after=0
  let wingOutside=0,wingInside=0
  for(let i=0;i<a.length;i++){
    if(a[i])before++
    if(b[i])after++
    if(a[i]&&b[i])overlap++
    if(!a[i]&&b[i])added++
    if(a[i]&&!b[i])removed++
    const wing=a[i]&2||b[i]&2
    if(wing){
      if((a[i]|b[i])&1)wingInside++
      else wingOutside++
    }
  }
  return [before,after,added,removed,overlap,wingOutside,wingInside]
}
const snapshots=new Map()
for(const frame of [100.9375,101,101.0625,154.9375,155,155.0625,297.9375,298,298.0625]){
  const data=gather(frame)
  snapshots.set(frame,data)
  console.log(frame,data.look,data.wings,data.stats)
}
for(const f of [101,155,298])for(const tilt of [0,20])for(const yaw of angles){
  const pre=raster(snapshots.get(f-.0625),yaw,tilt)
  const at=raster(snapshots.get(f),yaw,tilt)
  const later=raster(snapshots.get(f+.0625),yaw,tilt)
  rows.push([f,tilt,yaw,difference(pre,at),difference(at,later)])
}
const reveal=[]
for(const frame of [155,156.5,169,285,297.5,297.9375]){
  const data=snapshots.get(frame)||gather(frame)
  for(const yaw of angles){
    const mask=raster(data,yaw,0)
    let outside=0,inside=0
    for(const px of mask){
      if(px&2){
        if(px&1)inside++
        else outside++
      }
    }
    reveal.push([frame,yaw,outside,inside])
  }
}
const base={width,height,scale}
width*=2;height*=2;scale*=2
const refinement=[]
for(const [f,tilt,yaw] of [[101,20,157.5],[155,20,157.5],[298,20,135],[298,0,180]]){
  const a=raster(snapshots.get(f-.0625),yaw,tilt)
  const b=raster(snapshots.get(f),yaw,tilt)
  const c=raster(snapshots.get(f+.0625),yaw,tilt)
  refinement.push([f,tilt,yaw,difference(a,b),difference(b,c)])
}
const data={...hashes,three:T.REVISION,...base,angles,rows,reveal,refinement,
  settings:[...snapshots.values()].map(({frame,look,wings,stats})=>[frame,look,wings,stats])}
writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(data)+'\n')

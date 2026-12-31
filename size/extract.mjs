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
const actorModule=source.slice(source.indexOf('export async')).replace('const loader=new GLTFLoader()', 'const loader=new GLTFLoader().register(()=>({name:"geometry-only",loadTexture:()=>Promise.resolve(new T.Texture())}))').replace('const stage=makeStage(T,scene)', 'const stage={root:new T.Group()}').replace('const mount=mountBlade(T,scene,blade,assets.mount)','const mount=()=>{}').replace(/const mount=mountBlade[^\n]+/,'const mount=()=>{}')
const {createFilm}=await import('data:text/javascript;base64,'+Buffer.from('import {GLTFLoader} from "'+loaderURL+'"\n'+actorModule).toString('base64'))
const times=[]
const originalSetTime=T.AnimationMixer.prototype.setTime
T.AnimationMixer.prototype.setTime=function(time){
  times.push(time)
  return originalSetTime.call(this,time)
}
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(28,16/9,.02,80)
const film=await createFilm({THREE:T,scene,camera,assets})
const actor=scene.children[0],socket=scene.children[1]

function load(bytes) {
  const end = 20 + bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.subarray(20, end))
  function data(index) {
    const a = doc.accessors[index]
    const view = doc.bufferViews[a.bufferView]
    const ArrayType = {5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}[a.componentType]
    const stride = {SCALAR:1, VEC3:3, VEC4:4}[a.type]
    if (view.byteStride || !ArrayType || !stride) throw Error('Unexpected accessor')
    const offset = bytes.byteOffset + end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0)
    return new ArrayType(bytes.buffer, offset, a.count * stride)
  }
  const nodes = doc.nodes.map(n => {
    const node = new T.Object3D()
    node.name = n.name
    if (n.translation) node.position.fromArray(n.translation)
    if (n.rotation) node.quaternion.fromArray(n.rotation)
    if (n.scale) node.scale.fromArray(n.scale)
    return node
  })
  doc.nodes.forEach((n,i) => {
    for (const child of n.children || []) nodes[i].add(nodes[child])
  })
  const meshes = []
  doc.nodes.forEach((n,i) => {
    const node = nodes[i]
    if (n.mesh === undefined) return
    const triangles = []
    for (const p of doc.meshes[n.mesh].primitives) {
      const pos = data(p.attributes.POSITION)
      const ids = data(p.indices)
      const vertices = Array.from({length:pos.length/3}, (_,j) => new T.Vector3().fromArray(pos,j*3))
      for (let j=0; j<ids.length; j+=3) {
        triangles.push(new T.Triangle(...[0,1,2].map(k => vertices[ids[j+k]])))
      }
    }
    meshes.push({node, tree: build(triangles), triangles})
  })
  const animation = doc.animations[0]
  const tracks = animation.channels.map(({sampler,target}) => {
    const s = animation.samplers[sampler]
    if (s.interpolation !== 'LINEAR') throw Error('Unexpected interpolation')
    const rotation = target.path === 'rotation'
    const Track = rotation ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack
    const track = new Track('wing.'+target.path, data(s.input), data(s.output))
    const property = nodes[target.node][rotation ? 'quaternion' : target.path]
    const interpolant = track.createInterpolant()
    return time => property.fromArray(interpolant.evaluate(time))
  })
  return {nodes,meshes, pose(frame) {
    for (const track of tracks) track(frame/24)
    nodes[doc.scenes[doc.scene].nodes[0]].updateMatrixWorld(true)
  }}
}

function build(triangles) {
  const bounds = new T.Box3()
  for (const t of triangles) bounds.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c)
  if (triangles.length <= 8) return {bounds, triangles}
  const {x,y,z} = bounds.getSize(new T.Vector3())
  const axis = x>=y && x>=z ? 'x' : y>=z ? 'y' : 'z'
  const center = t => t.a[axis]+t.b[axis]+t.c[axis]
  triangles.sort((a,b) => center(a)-center(b))
  const split = triangles.length >> 1
  return {bounds, children:[build(triangles.slice(0,split)),build(triangles.slice(split))]}
}

const ray = new T.Ray()
const hit = new T.Vector3()
function pierce(a,b,points) {
  for (const [start,end] of [[a.a,a.b],[a.b,a.c],[a.c,a.a]]) {
    ray.origin.copy(start)
    ray.direction.subVectors(end,start)
    if (ray.intersectTriangle(b.a,b.b,b.c,false,hit) &&
        hit.distanceToSquared(start) <= start.distanceToSquared(end)) points.push(hit.clone())
  }
}

function crossings(a,b,record) {
  const relative = b.node.matrixWorld.clone().invert().multiply(a.node.matrixWorld)
  const box = new T.Box3()
  const triangle = new T.Triangle()
  function visit(left,right) {
    if (!box.copy(left.bounds).applyMatrix4(relative).intersectsBox(right.bounds)) return
    if (left.children && (!right.children || left.bounds.getSize(hit).lengthSq() > right.bounds.getSize(hit).lengthSq())) {
      for (const child of left.children) visit(child,right)
    } else if (right.children) {
      for (const child of right.children) visit(left,child)
    } else {
      for (const t of left.triangles) {
        triangle.copy(t)
        for (const p of [triangle.a,triangle.b,triangle.c]) p.applyMatrix4(relative)
        for (const u of right.triangles) {
          const points = []
          pierce(triangle,u,points)
          pierce(u,triangle,points)
          if (points.length >= 2) record(t,u,points[0],points[1])
        }
      }
    }
  }
  visit(a.tree,b.tree)
}

const bytes=assets.wings, hash=sha
const {meshes,nodes,pose}=load(bytes)
const banks=nodes.filter(n=>n.name.includes('Bank'))
const pivots=banks.map(n=>n.position.clone())
const collar=banks[0].parent.parent
const scale=n=>n.getWorldScale(new T.Vector3()).x
pose(169)
const span=meshes.find(m=>m.node.parent===banks[0]).tree.bounds.max.x
if(Math.abs(span-.2852453)>1e-5 || Math.abs(scale(banks[0])-1.048)>1e-5 || Math.abs(scale(collar)-1)>1e-5)
  throw Error('Unexpected units')
const pairs=[]
for(const a of meshes) for(const b of meshes){
  const bank=a.node.parent
  const other=b.node.parent
  if(!banks.includes(bank)||banks.includes(other)&&bank.name>=other.name) continue
  pairs.push({a,b,type:banks.includes(other)?'bank':b.node.name.includes('Gorget')?'gorget':'clasp'})
}
const round=x=>+x.toFixed(4)
const views=[0,45,90].map(degrees=>{
  const angle=degrees*Math.PI/180
  return new T.Vector3(Math.cos(angle),0,Math.sin(angle))
})
function bounds(){
  const edges=views.map(()=>[Infinity,-Infinity])

  const point=new T.Vector3()
  for(const {node,triangles} of meshes){
    const index=banks.indexOf(node.parent)
    if(index<0)continue
    for(const triangle of triangles)for(const v of [triangle.a,triangle.b,triangle.c]){
      point.copy(v).applyMatrix4(node.matrixWorld).multiplyScalar(1000)

      views.forEach((axis,i)=>{
        const x=axis.dot(point)
        edges[i][0]=Math.min(edges[i][0],x)
        edges[i][1]=Math.max(edges[i][1],x)
      })
    }
  }
  return edges
}
function sample(frame,step,base=0,depth=1){
  pose(frame)
  const normal=new T.Vector3(0,0,1).transformDirection(collar.matrixWorld)
  banks.forEach((bank,i)=>{
    const inverse=new T.Matrix3().setFromMatrix4(bank.parent.matrixWorld).invert()
    bank.position.copy(pivots[i]).addScaledVector(normal.clone().applyMatrix3(inverse),(base+step*(i%3))*.001)
  })
  collar.updateMatrixWorld(true)
  banks.forEach((bank,i)=>{
    const start=pivots[i].clone().applyMatrix4(bank.parent.matrixWorld)
    const shift=bank.getWorldPosition(new T.Vector3()).sub(start).multiplyScalar(1000)
    if(shift.distanceTo(normal.clone().multiplyScalar(base+step*(i%3)))>1e-5)
      throw Error('Unexpected bank displacement')
  })
  for(const mesh of meshes){
    const bank=mesh.node.parent
    if(!banks.includes(bank))continue
    mesh.original??=mesh.triangles.map(t=>t.clone())
    const v=normal.clone().transformDirection(mesh.node.matrixWorld.clone().invert())
    const scaleMM=scale(mesh.node)*1000
    const point=new T.Vector3()
    for(let i=0;i<mesh.original.length;i++){
      const t=mesh.triangles[i].copy(mesh.original[i])
      for(const p of [t.a,t.b,t.c]){
        const z=p.dot(v)*scaleMM
        const radial=Math.sqrt(Math.max(0,p.lengthSq()*scaleMM**2-z*z))
        const factor=1-(1-depth)*T.MathUtils.smoothstep(radial,10,60)
        p.addScaledVector(v,(factor-1)*z/scaleMM)
      }
    }
    mesh.tree=build(mesh.triangles.slice())
  }
  const hits=[]
  const lengths={bank:0,gorget:0,clasp:0}
  for(const {a,b,type} of pairs) crossings(a,b,(t,u,p,q)=>{
    if(p.distanceTo(q)>0) hits.push(a.node.parent.name+' / '+b.node.parent.name)
    lengths[type]+=p.distanceTo(q)*scale(b.node)*1000
  })
  const mount=connect(frame)
  const edges=bounds()

  return {frame,mount,pairs:[...new Set(hits)],bank:round(lengths.bank),gorget:round(lengths.gorget),clasp:round(lengths.clasp),edges:edges.map(e=>e.map(round))}
}
const frames=Array.from({length:286},(_,i)=>155+i/2)
const evidence={sha256:hash(bytes),three:T.REVISION,embeddedMatch:true,spanMM:round(span*1000),scale169:1.048,passes:[]}




const V=(x,y,z)=>new T.Vector3(x,y,z)
const mm=point=>point.clone().multiplyScalar(1000)
const unit=point=>point.clone().multiplyScalar(.001)
const shell=bank=>meshes.find(m=>m.node.parent===bank&&m.node.name.endsWith('.001'))
const pins=banks.map(bank=>{
  const triangles=shell(bank).triangles
  let distance=Infinity, index=0
  for(let i=0;i<triangles.length;i++){
    const t=triangles[i]
    const d=t.getMidpoint(V()).length()
    if(d<distance){index=i;distance=d}
  }
  return index
})
function rod(label,start,end,radius,tip=radius){
  const axis=end.clone().sub(start).normalize()
  const a=V(0,1,0).cross(axis).normalize()
  const b=axis.clone().cross(a)
  const rings=[start,end].map((point,i)=>Array.from({length:8},(_,j)=>{
    const theta=j*Math.PI/4
    return point.clone().addScaledVector(a,Math.cos(theta)*(i?tip:radius))
      .addScaledVector(b,Math.sin(theta)*(i?tip:radius))
  }))
  const triangles=[]
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const [base,cap]=rings
    triangles.push(new T.Triangle(base[i],base[j],cap[j]),new T.Triangle(base[i],cap[j],cap[i]),
      new T.Triangle(start,base[j],base[i]),new T.Triangle(end,cap[i],cap[j]))
  }
  const node=new T.Object3D()
  node.name=label

  node.updateMatrixWorld(true)
  return {node,triangles,tree:build(triangles),start,end,radius,tip}
}

function connect(frame){
  const links=[]
  const joints=[]
  const errors=[]
  const bounds=[Infinity,-Infinity]
  const origins=[]
  for(let side=0;side<2;side++){
    const sign=side?-1:1
    const name=side?'R':'L'
    const size=scale(collar)
    const origin=banks[side*3].parent.position.clone().multiplyScalar(size)
    const entry=side?anchor.clone().multiplyScalar(size):origin.clone().add(V(-2.55*sign,0,-31).multiplyScalar(.001*size))
    const foot=origin.clone().add(V(-20*sign,side?shift[1]:0,-36).multiplyScalar(.001*size))
    const end=origin.clone().add(V(-.020*sign*size,side?.001*shift[1]*size:0,-.122))
    const base=rod('foot '+name,entry.clone().addScaledVector(entry.clone().sub(foot).normalize(),(side&&adjusted ? .0003 : .0005)*size),foot,side&&adjusted ? .00025*size : .001*size,.001*size)
    const rail=rod('rail '+name,foot,end,.001*size)
    links.push(base,rail)
    const index=side?anchorIndex:3
    const surface=meshes[index]
    const gap=Math.min(...surface.triangles.map(t=>t.closestPointToPoint(entry.clone().divideScalar(size),V()).distanceTo(entry.clone().divideScalar(size))))*1000
    origins.push(round(gap))
    for(let j=0;j<3;j++){
      const idx=side*3+j
      const bank=banks[idx]
      const mesh=shell(bank)
      const local=mesh.triangles[pins[idx]].getMidpoint(V())
      const anchor=mesh.node.localToWorld(local.clone())
      const depth=50+36*j
      const socket=origin.clone().add(V(-20*sign*size,side?shift[1]*size:0,-depth).multiplyScalar(.001))
      const cap=anchor.clone().addScaledVector(anchor.clone().sub(socket).normalize(),.00025*scale(bank))
      const arm=rod('arm '+(j+1)+' '+name,socket,cap,.0008*size,.0005*scale(bank))
      arm.pin=anchor
      links.push(arm)
      const d=mesh.triangles[pins[idx]].closestPointToPoint(mesh.node.worldToLocal(arm.pin.clone()),V())
      const gap=mesh.node.localToWorld(d).distanceTo(arm.pin)*1000
      joints.push({bank:bank.name,gap:round(gap),length:round(arm.start.distanceTo(arm.end)*1000),
        pin:mm(anchor).toArray().map(round),socket:mm(socket).toArray().map(round)})
    }
  }
  currentLinks=links

  const distinct=new Set()
  const attached=new Set()
  const maxRadius={}
  const interfaces={}
  for(const link of links){
    for(const tri of link.triangles)for(const v of [tri.a,tri.b,tri.c]){
      bounds[0]=Math.min(bounds[0],v.z*1000)
      bounds[1]=Math.max(bounds[1],v.z*1000)
    }
    for(const mesh of meshes){
      const isFoot=link.node.name.startsWith('foot')&&['.001','.003'].some(suffix=>
        mesh.node.name==='02 | Gorget '+link.node.name.at(-1)+suffix)||link.node.name==='foot R'&&mesh.node===meshes[anchorIndex].node
      const isArm=link.node.name.startsWith('arm')&&mesh.node.name==='06 | Primaries '+link.node.name.slice(4)+'.001'
      const label=link.node.name+' / '+mesh.node.name
      crossings(link,mesh,(t,u,p,q)=>{
        const dist=Math.max(...[p,q].map(point=>mesh.node.localToWorld(point.clone()).distanceTo(link.end)*1000))
        const allowed=isFoot?Math.max(...[p,q].map(point=>mesh.node.localToWorld(point.clone()).distanceTo(link.start)*1000))<=1.5*scale(mesh.node):
          isArm&&dist<=1.5*scale(mesh.node)
        if(allowed){attached.add(link.node.name);interfaces[label]=Math.max(interfaces[label]||0,(isFoot?Math.max(...[p,q].map(point=>mesh.node.localToWorld(point.clone()).distanceTo(link.start)*1000)):dist)/scale(mesh.node))}
        else distinct.add(label)
        if(isArm)maxRadius[label]=Math.max(maxRadius[label]||0,dist)
      })
    }
  }
  const joins=[]
  for(const a of links)for(const b of links){
    if(a.node.name>=b.node.name)continue
    let joined=false
    crossings(a,b,(t,u,p,q)=>{if(p.distanceTo(q)>0)joined=true})
    if(!joined)continue
    const same=a.node.name.at(-1)===b.node.name.at(-1)
    const rail=b.node.name.startsWith('rail')
    const label=a.node.name+' / '+b.node.name
    if(rail&&same)joins.push(label)
    else distinct.add(label)
  }
    const projected=views.map(axis=>{
    const values=links.flatMap(l=>l.triangles.flatMap(t=>[t.a,t.b,t.c].map(p=>axis.dot(p)*1000)))
    return [round(Math.min(...values)),round(Math.max(...values))]
  })
  return {joints,joins,origins,interfaces,projected,bounds:bounds.map(round),unintended:[...distinct],attached:[...attached],maxRadius}
}

let currentLinks=[]
const actorParts=[]
const wingParts=[]
film.sample(169)
actor.traverse(node=>{
  if(!node.isMesh||!node.visible)return
  const vertices=Array.from({length:node.geometry.attributes.position.count},()=>V())
  const ids=node.geometry.index.array
  const triangles=[]
  for(let i=0;i<ids.length;i+=3)triangles.push(new T.Triangle(vertices[ids[i]],vertices[ids[i+1]],vertices[ids[i+2]]))
  actorParts.push({source:node,node:new T.Object3D(),vertices,triangles})
})
socket.traverse(node=>{if(node.isMesh)wingParts.push(node)})
function updateTree(tree){
  const box=tree.bounds.makeEmpty()
  if(tree.children)for(const child of tree.children)box.union(updateTree(child))
  else for(const t of tree.triangles)box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c)
  return box
}
const local=new T.Matrix4()
let maxTransform=0
let maxSkinCheck=0
const initial=actorParts.map(p=>[p.source.name,p.triangles.length,p.vertices.length])
let target
function actorPose(frame){
  times.length=0
  const state=film.sample(frame)
  target=state.target.clone()
  if(times.length!==2||times[0]!==((frame+1)/24)||times[1]!==frame/24)throw Error('Unexpected actor or wing clock')
  if(!state.info.wings||state.info.costume!=='Mid'||state.info.frame!==frame)throw Error('Unexpected time')
  const inverse=socket.matrixWorld.clone().invert()
  pose(frame)
  for(const part of meshes){

    const ref=wingParts[meshes.indexOf(part)]
    if(ref.name!==part.node.name.replaceAll(' ','_').replaceAll('.','')||ref.geometry.index.count!==part.triangles.length*3)throw Error('Wing index mismatch')
    local.multiplyMatrices(inverse,ref.matrixWorld)
    maxTransform=Math.max(maxTransform,...local.elements.map((v,i)=>Math.abs(v-part.node.matrixWorld.elements[i])))
  }
  for(const p of actorParts){
    if(!p.source.visible||!p.source.isSkinnedMesh)throw Error('Invalid actor selection')
    local.multiplyMatrices(inverse,p.source.matrixWorld)
    for(let i=0;i<p.vertices.length;i++)p.source.getVertexPosition(i,p.vertices[i]).applyMatrix4(local)
    for(const i of [0,Math.floor(p.vertices.length/2),p.vertices.length-1]){
      const world=p.source.getVertexPosition(i,V()).applyMatrix4(p.source.matrixWorld)
      maxSkinCheck=Math.max(maxSkinCheck,world.distanceTo(p.vertices[i].clone().applyMatrix4(socket.matrixWorld)))
    }
    if(!p.tree)p.tree=build(p.triangles.slice())
    else updateTree(p.tree)
  }
}
function hitActor(parts){
  const results={}
  for(const part of parts)for(const actorPart of actorParts){
    const name=part.node.name+' / '+actorPart.source.name
    crossings(part,actorPart,(t,u,p,q)=>{
      const len=p.distanceTo(q)*1000
      if(len<1e-7)return
      const record=results[name]??={segments:0,lengthMM:0}
      record.segments++
      record.lengthMM+=len
    })
  }
  for(const entry of Object.values(results))entry.lengthMM=round(entry.lengthMM)
  return results
}
const tracks={
  rear:[[155,24],[156,30],[157,32],[160,20],[183,20],[190,29],[195,37],[201,37],[210,20],[226,20],[232,26],[235,30],[242,20],[263,20],[264.5,18],[265,20],[265.5,26],[266,24],[267,28],[270.5,28],[271,24],[272,20],[278,20],[282,29],[285,32],[289,20],[295,20],[296.5,25],[297.5,28]],
  calm:[[155,24],[157,28],[160,20],[263,20],[264,18],[265,18],[265.5,26],[266,24],[267,28],[270.5,28],[271,24],[272,20],[295,20],[297.5,20]]
}
function interpolate(keys,f){
  const i=keys.findIndex(k=>k[0]>=f)
  if(i===0)return keys[0][1]
  const [a,x]=keys[i-1],[b,y]=keys[i]
  return round(T.MathUtils.lerp(x,y,T.MathUtils.smoothstep(f,a,b)))
}

function seat(frame){

  const offset=interpolate(tracks.rear,frame)
  const size=scale(collar)
  const y=40*size
  const x=5*size
  const mid=actorParts[0]
  const skin=[]
  const ray=new T.Ray(V(x*.001,y*.001,-.5),V(0,0,1))
  for(const t of mid.triangles){
    const point=ray.intersectTriangle(t.a,t.b,t.c,false,V())
    if(point)skin.push(point.z*1000)
  }
  if(!skin.length)throw Error('No seat skin')
  const rear=Math.min(...skin)
  const clasp=-8.5407*size-offset
  const gap=rear-clasp
  const radius=.6*size
  const seat=rod('seat',V(x*.001,y*.001,(clasp+offset-.4*size)*.001),V(x*.001,y*.001,(rear+offset+.4*size)*.001),radius*.001)
  const socketContacts=[]
  const unintended=[]
  for(const part of [...meshes,...currentLinks]){
    let contact=false
    crossings(seat,part,(t,u,p,q)=>{
      if(p.distanceTo(q)<=1e-10)return
      const distance=Math.max(...[p,q].map(v=>part.node.localToWorld(v.clone()).distanceTo(V(x*.001,y*.001,(clasp+offset)*.001))))
      if(part.node.name==='02 | Gorget L.001'&&distance<=.002*size)contact=true
      else unintended.push(part.node.name)
    })
    if(contact)socketContacts.push(part.node.name)
  }
  const actorContacts=[]
  for(const part of actorParts){
    part.node.position.set(0,0,offset*.001)
    part.node.updateMatrixWorld(true)
    let contact=false
    crossings(seat,part,(t,u,p,q)=>{
      if(p.distanceTo(q)<=1e-10)return
      const distance=Math.max(...[p,q].map(v=>v.distanceTo(V(x*.001,y*.001,rear*.001))))
      if(part===mid&&distance<=.002*size)contact=true
      else unintended.push(part.source.name)
    })
    if(contact)actorContacts.push(part.source.name)
  }
  seatPart=seat
  return {frame,offset,y:round(y),gap:round(gap),radius:round(radius),rear:round(rear),clasp:round(clasp),
    socketContacts,actorContacts,unintended:[...new Set(unintended)]}
}


let seatPart
let shift=[0,0],adjusted=false


const keys=[[155,0],[263,0],[265.625,8],[265.875,8],[267.75,0],[269.5,0],[271.25,-10],[272.25,-10],[275,0],[297.5,0]]
let seatState
function prepare(frame){
  banks.forEach((bank,i)=>bank.position.copy(pivots[i]))
  actorPose(frame)
  shift=[0,0]
  adjusted=false
  sample(frame,-36,-50,.5)
  const chair=seat(frame)
  seatState=chair.actorContacts.length===1&&chair.socketContacts.length===1&&!chair.unintended.length
  adjusted=true
  shift=[0,interpolate(keys,frame)]
  const result=connect(frame)
  return result
}


const hair=actorParts.find(p=>p.source.name.includes('Strands'))
const ids=hair.source.geometry.index.array
const vertexId=new Map(hair.vertices.map((v,i)=>[v,i]))
const guides=[]
const vertexGuide=new Map()
const linked=Array.from({length:hair.vertices.length},()=>new Set())
for(let i=0;i<ids.length;i+=3){
  for(let j=0;j<3;j++){
    linked[ids[i+j]].add(ids[i+(j+1)%3])
    linked[ids[i+(j+1)%3]].add(ids[i+j])
  }
}
for(let i=0;i<linked.length;i++){
  if(vertexGuide.has(i))continue
  const pending=[i],indices=[]
  while(pending.length){
    const k=pending.pop()
    if(vertexGuide.has(k))continue
    vertexGuide.set(k,guides.length)
    indices.push(k)
    pending.push(...linked[k])
  }
  guides.push(indices.sort((a,b)=>a-b))
}
const guideOf=t=>vertexGuide.get(vertexId.get(t.a))
const indexOf=v=>vertexId.get(v)
const parts=[...new Set(guides.map(g=>g.length))]
console.log('strand components',guides.length,parts)

const idsToShift=[138,139,140]
const rootIndices=idsToShift.flatMap(g=>guides[g])
function morph(delta,weight=1){
  for(const g of idsToShift){
    const indices=guides[g]
    for(let i=0;i<indices.length;i++){
      const u=Math.floor(i/3)/(indices.length/3-1)
      const k=T.MathUtils.smoothstep(u,.25,.85)*weight
      hair.vertices[indices[i]].addScaledVector(delta,.001*k)
    }
  }
  updateTree(hair.tree)
}

const moved=new Set(idsToShift)
const subset={node:hair.node,triangles:hair.triangles.filter(t=>moved.has(guideOf(t)))}
const other={node:hair.node,triangles:hair.triangles.filter(t=>!moved.has(guideOf(t)))}
subset.tree=build(subset.triangles.slice())
other.tree=build(other.triangles.slice())
const singles=idsToShift.map(g=>{
  const triangles=subset.triangles.filter(t=>guideOf(t)===g)
  return {node:hair.node,triangles,tree:build(triangles.slice()),g}
})
function touched(){
  updateTree(subset.tree)
  const records={}
  const count=(a,b,label)=>{
    crossings(a,b,(t,u,p,q)=>{
      if(p.distanceTo(q)<1e-10)return
      const name=guideOf(t)+' / '+(b===other?'strand '+guideOf(u):label)
      const row=records[name]??={length:0,hits:0}
      row.hits++
      row.length+=p.distanceTo(q)*1000
    })
  }
  for(const m of [...meshes,...currentLinks,seatPart,...actorParts.filter(m=>m!==hair),other])
    count(subset,m,m.source?.name??m.node.name)
  for(let i=0;i<singles.length;i++)for(let j=i+1;j<singles.length;j++){
    updateTree(singles[i].tree)
    updateTree(singles[j].tree)
    count(singles[i],singles[j],'strand '+singles[j].g)
  }
  for(const item of Object.values(records))item.length=round(item.length)
  return records
}
function centerlines(){
  return idsToShift.map(g=>{
    const points=guides[g]
    const rings=[]
    for(let i=0;i<points.length;i+=3){
      const c=V()
      for(let k=0;k<3;k++)c.add(hair.vertices[points[i+k]])
      rings.push(c.divideScalar(3))
    }
    return rings
  })
}
function compare(before,after){
  const ratios=[]
  const totals=[]
  for(let i=0;i<before.length;i++){
    let s=0,t=0
    for(let j=1;j<before[i].length;j++){
      const a=before[i][j].distanceTo(before[i][j-1])
      const b=after[i][j].distanceTo(after[i][j-1])
      s+=a;t+=b
      ratios.push((b/a-1)*100)
    }
    totals.push(100*(t/s-1))
  }
  return [Math.min(...ratios),Math.max(...ratios),Math.min(...totals),Math.max(...totals)].map(round)
}

function route(base,dy,dz,n=20){
  const axis=base.end.clone().sub(base.start)
  const rings=[]
  const centers=[]
  let normal=null
  const tip=base.tip
  for(let k=0;k<=n;k++){
    const t=k/n, w=4*t*(1-t)
    const c=base.start.clone().addScaledVector(axis,t).add(V(0,dy*w*.001,dz*w*.001))
    const tangent=axis.clone().add(V(0,dy*4*(1-2*t)*.001,dz*4*(1-2*t)*.001)).normalize()
    normal=(normal||V(0,1,0).cross(tangent)).projectOnPlane(tangent).normalize()
    const second=tangent.clone().cross(normal)
    const r=base.radius+(tip-base.radius)*t
    rings.push(Array.from({length:8},(_,i)=>c.clone().addScaledVector(normal,r*Math.cos(i*Math.PI/4)).addScaledVector(second,r*Math.sin(i*Math.PI/4))))
    centers.push(c)
  }
  const triangles=[]
  for(let k=0;k<n;k++){
    const a=rings[k],b=rings[k+1]
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      triangles.push(new T.Triangle(a[i],a[j],b[j]),new T.Triangle(a[i],b[j],b[i]))
      if(k===0)triangles.push(new T.Triangle(base.start,a[j],a[i]))
      if(k===n-1)triangles.push(new T.Triangle(base.end,b[i],b[j]))
    }
  }
  return {...base,triangles,tree:build(triangles),centers,rings}
}
function check(foot){
  const labels=[]
  const shell=[]
  for(const m of meshes){
    crossings(foot,m,(a,b,p,q)=>{
      const d=Math.max(...[p,q].map(v=>m.node.localToWorld(v.clone()).distanceTo(foot.start)))/scale(m.node)
      const allow=m.node===meshes[anchorIndex].node&&d<=.0015
      if(allow)shell.push(m.node.name)
      else labels.push(m.node.name)
    })
  }
  let join=false
  for(const l of currentLinks){
    if(l.node.name==='foot R')continue
    crossings(foot,l,(a,b,p,q)=>{
      if(p.distanceTo(q)===0)return
      if(l.node.name==='rail R')join=true
      else labels.push(l.node.name)
    })
  }
  const hits=hitActor([foot])
  return {shell:!!shell.length,join,labels:[...new Set(labels)],hits:Object.keys(hits)}
}


function footAt(frame,dy,dz){
  const base=currentLinks.find(l=>l.node.name==='foot R')
  return dy||dz?route(base,dy,dz):base
}
function checkFoot(foot){
  const tags=[]
  const contact=hitActor([foot])
  if(Object.keys(contact).length)tags.push('actor')
  for(const m of meshes){
    let expected=false
    crossings(foot,m,(a,b,p,q)=>{
      const d=Math.max(...[p,q].map(v=>m.node.localToWorld(v.clone()).distanceTo(foot.start)))/scale(m.node)
      if(/Gorget R\.00[13]$/.test(m.node.name)&&d<=.0015)expected=true
      else tags.push(m.node.name)
    })
    if(expected)tags.push('attached')
  }
  let join=false
  for(const l of currentLinks){
    if(l.node.name==='foot R')continue
    crossings(foot,l,(a,b,p,q)=>{
      if(p.distanceTo(q)===0)return
      if(l.node.name==='rail R')join=true
      else tags.push(l.node.name)
    })
  }
  return {attached:tags.includes('attached'),join,unexpected:tags.filter(t=>t!=='attached')}
}
function contactsOf(foot){
  const out=[]
  crossings(foot,hair,(a,b,p,q)=>{
    if(p.distanceTo(q)>1e-10)out.push(guideOf(b))
  })
  return [...new Set(out)]
}

let entryX=2.55,entryY=0


let anchor=V(-.11945,.111,-.053),anchorIndex=7
const alternate=V(-.110,.106,-.048500001430511475)
const keysOffset=[[155,0],[264.25,0],[265.5,1],[265.875,1],[266.5,0],[297.5,0]]
const base=[
  ...Array.from({length:571},(_,i)=>155+i/4),
  ...Array.from({length:9},(_,i)=>265.25+i/8),
  ...Array.from({length:19},(_,i)=>270.625+i/8),
  ...Array.from({length:65},(_,i)=>265+i/32),
  ...Array.from({length:65},(_,i)=>271+i/32)
]
const poses=[...new Set([270.375,...base,...Array.from({length:129},(_,i)=>265+i/64),
  ...Array.from({length:161},(_,i)=>265.25+i/128)])].sort((a,b)=>a-b)
const rows=[]
const graph=[]
const collisionLength=items=>round(Object.values(items).reduce((n,v)=>n+v.lengthMM,0))

anchor=alternate.clone()
anchorIndex=5

function sleeve(foot,size,outer=.60,bore=.36,length=9.5){
  const axis=foot.end.clone().sub(foot.start).normalize()
  const front=foot.end.clone().addScaledVector(axis,-length*size*.001)
  const pin=rod('pin R',foot.start,foot.start.clone().addScaledVector(axis,length*size*.001),.00025*size)
  const a=V(0,1,0).cross(axis).normalize()
  const b=axis.clone().cross(a)
  const ring=(center,r)=>Array.from({length:8},(_,i)=>center.clone().addScaledVector(a,r*size*.001*Math.cos(i*Math.PI/4)).addScaledVector(b,r*size*.001*Math.sin(i*Math.PI/4)))
  const o0=ring(front,outer),o1=ring(foot.end,outer)
  const i0=ring(front,bore),i1=ring(foot.end,bore)
  const triangles=[]
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    for(const [p,q] of [[o0,o1],[i1,i0],[i0,o0],[o1,i1]]){
      triangles.push(new T.Triangle(p[i],p[j],q[j]),new T.Triangle(p[i],q[j],q[i]))
    }
  }
  const node=new T.Object3D()
  node.name='sleeve R'
  node.updateMatrixWorld(true)
  const tube={node,triangles,tree:build(triangles),start:front,end:foot.end}
  const overlap=2*length-foot.start.distanceTo(foot.end)*1000/size
  const boreGap=(bore-.25)*Math.cos(Math.PI/8)
  return {pin,tube,overlap,boreGap}
}
const direction=v=>V(...v).normalize()
const tangent=direction([0.629614212468338,0.211143162959118,-0.74766604055119])
function solid(name,triangles){
  const node=new T.Object3D()
  node.name=name
  node.updateMatrixWorld(true)
  return {node,triangles,tree:build(triangles)}
}
function housing(name,c,axis,scale,shaftRadius,outer=.82,inner=.74){
  const triangles=[]
  const a=V(0,1,0).cross(axis).normalize()
  const b=axis.clone().cross(a)
  const aperture=40+T.MathUtils.radToDeg(Math.asin(shaftRadius/inner))+2
  const ring=(radius,angle)=>Array.from({length:16},(_,i)=>{
    const p=i*Math.PI/8
    const u=T.MathUtils.degToRad(angle)
    return c.clone().addScaledVector(axis,radius*scale*.001*Math.cos(u))
      .addScaledVector(a,radius*scale*.001*Math.sin(u)*Math.cos(p))
      .addScaledVector(b,radius*scale*.001*Math.sin(u)*Math.sin(p))
  })
  const strip=(p,q)=>{
    for(let i=0;i<16;i++){
      const j=(i+1)%16
      triangles.push(new T.Triangle(p[i],p[j],q[j]),new T.Triangle(p[i],q[j],q[i]))
    }
  }
  const cap=(p,center)=>{
    for(let i=0;i<16;i++)triangles.push(new T.Triangle(p[i],p[(i+1)%16],center))
  }
  let first=null
  for(const r of [outer,inner]){
    let previous=ring(r,aperture)
    if(first)strip(first,previous)
    else first=previous
    for(let k=1;k<=8;k++){
      const next=ring(r,aperture+(170-aperture)*k/8)
      strip(previous,next)
      previous=next
    }
    cap(previous,c.clone().addScaledVector(axis,-r*scale*.001))
  }
  return {...solid(name,triangles),aperture}
}
function ball(name,c,axis,size,r=.68){
  const a=V(0,1,0).cross(axis).normalize()
  const b=axis.clone().cross(a)
  const triangles=[]
  const rings=[]
  for(let k=1;k<12;k++){
    const radians=k*Math.PI/12
    const ring=Array.from({length:16},(_,j)=>{
      const p=j*Math.PI/8
      return c.clone().addScaledVector(axis,r*size*.001*Math.cos(radians))
        .addScaledVector(a,r*size*.001*Math.sin(radians)*Math.cos(p))
        .addScaledVector(b,r*size*.001*Math.sin(radians)*Math.sin(p))
    })
    rings.push(ring)
  }
  for(let i=0;i<rings.length;i++)for(let j=0;j<16;j++){
    const k=(j+1)%16, p=rings[i], q=rings[i+1]
    if(i===0)triangles.push(new T.Triangle(p[j],p[k],c.clone().addScaledVector(axis,r*size*.001)))
    if(q)triangles.push(new T.Triangle(p[j],p[k],q[k]),new T.Triangle(p[j],q[k],q[j]))
    else triangles.push(new T.Triangle(p[j],p[k],c.clone().addScaledVector(axis,-r*size*.001)))
  }
  return solid(name,triangles)
}

const width=1920,height=1080,ss=4
const samplePoint=V()
function nearest(part,ray){
  const localRay=ray.clone().applyMatrix4(part.inverse)
  let best=Infinity
  function visit(node){
    if(!localRay.intersectsBox(node.bounds))return
    if(node.children){
      for(const child of node.children)visit(child)
    }else{
      for(const t of node.triangles){
        if(localRay.intersectTriangle(t.a,t.b,t.c,false,samplePoint)){
          const value=samplePoint.distanceTo(localRay.origin)*part.size
          if(value<best)best=value
        }
      }
    }
  }
  visit(part.tree)
  return best
}
function cameraView(yaw,pitch,zoom){
  const cam=camera.clone()
  const offset=cam.position.clone().sub(target)
  const radius=offset.length()
  const delta=new T.Quaternion().setFromAxisAngle(V(0,1,0),T.MathUtils.degToRad(yaw))
  offset.applyQuaternion(delta)
  const elev=Math.asin(offset.y/radius)
  const goal=T.MathUtils.clamp(elev+T.MathUtils.degToRad(pitch),-Math.PI*.49,Math.PI*.49)
  if(pitch){
    const axis=V(0,1,0).cross(offset).normalize()
    const q=new T.Quaternion().setFromAxisAngle(axis,elev-goal)
    offset.applyQuaternion(q);delta.premultiply(q)
  }
  cam.position.copy(target).addScaledVector(offset,1/zoom)
  cam.quaternion.premultiply(delta).normalize()
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
  return cam
}
function projectBounds(cam,part){
  const transform=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    .multiply(socket.matrixWorld).multiply(part.node.matrixWorld)
  const box=[Infinity,Infinity,-Infinity,-Infinity]
  for(const t of part.triangles)for(const p of [t.a,t.b,t.c]){
    const q=p.clone().applyMatrix4(transform)
    box[0]=Math.min(box[0],(q.x+1)*width/2)
    box[1]=Math.min(box[1],(1-q.y)*height/2)
    box[2]=Math.max(box[2],(q.x+1)*width/2)
    box[3]=Math.max(box[3],(1-q.y)*height/2)
  }
  return box
}
function measure(cam,geometry,occluders,plain){
  const inverse=socket.matrixWorld.clone().invert()
  const origin=cam.position.clone().applyMatrix4(inverse)
  const housingParts=geometry.slice(0,4)
  const boxes=housingParts.map(p=>projectBounds(cam,p))
  const footprint=boxes.slice(0,2).map(box=>[round(box[2]-box[0]),round(box[3]-box[1])])
  const results=[0,0,0,0,0]
  const candidates=new Set()
  for(const box of boxes){
    const x0=Math.max(0,Math.floor(box[0]*ss))
    const y0=Math.max(0,Math.floor(box[1]*ss))
    const x1=Math.min(width*ss,Math.ceil(box[2]*ss))
    const y1=Math.min(height*ss,Math.ceil(box[3]*ss))
    for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++)candidates.add(y*width*ss+x)
  }
  const ray=new T.Ray()
  for(const pixel of candidates){
    const x=(pixel%(width*ss)+.5)/ss
    const y=(Math.floor(pixel/(width*ss))+.5)/ss
    const targetXY=V(x*2/width-1,1-y*2/height,0).unproject(cam).applyMatrix4(inverse)
    ray.set(origin,targetXY.sub(origin).normalize())
    let front=Infinity,id=-1
    for(let i=0;i<housingParts.length;i++){
      const d=nearest(housingParts[i],ray)
      if(d<front){front=d;id=i}
    }
    if(id<0)continue
    results[0]++
    let sceneDepth=Infinity
    for(const part of occluders)sceneDepth=Math.min(sceneDepth,nearest(part,ray))
    if(front>=sceneDepth)continue
    let plainDepth=Infinity
    for(const part of plain)plainDepth=Math.min(plainDepth,nearest(part,ray))
    if(plainDepth<=front)continue
    results[1]++
    if(id===0||id===2)results[2]++
    else results[3]++
    if(plainDepth>=sceneDepth)results[4]++
  }
  return {footprint,area:results.map(x=>round(x/(ss*ss)))}
}
function frameTest(frame){
  prepare(frame)
  const size=scale(collar)
  const foot=currentLinks.find(l=>l.node.name==='foot R')
  const {pin,tube}=sleeve(foot,size)
  const axis=tangent.clone()
  const a=housing('enamel socket',foot.start,axis,size,.25)
  const b=housing('rail socket',foot.end,axis.clone().negate(),size,.6,1.48,1.36)
  const ba=ball('enamel ball',foot.start,axis,size)
  const bb=ball('rail ball',foot.end,axis.clone().negate(),size,1.30)
  const geometry=[a,b,ba,bb,pin,tube]
  const common=[...actorParts,...meshes,...currentLinks.filter(l=>l!==foot),seatPart,pin,tube]
  for(const part of [...common,...geometry]){
    part.inverse=part.node.matrixWorld.clone().invert()
    part.size=scale(part.node)
  }
  const front=cameraView(0,0,1)
  const rear=cameraView(180,0,5)
  const normal=foot.end.clone().add(foot.start).multiplyScalar(.5).applyMatrix4(socket.matrixWorld).sub(target).normalize()
  const starting=camera.position.clone().sub(target).normalize()
  const yaw=T.MathUtils.radToDeg(Math.atan2(normal.x,normal.z)-Math.atan2(starting.x,starting.z))
  const pitch=T.MathUtils.clamp(T.MathUtils.radToDeg(Math.asin(normal.y)-Math.asin(starting.y)),-80,80)
  const close=cameraView(yaw,pitch,5)
  const simple=[pin,tube]
  const occluders=common.slice(0,-2)
  return {frame,front:measure(front,geometry,occluders,simple),rear:measure(rear,geometry,occluders,simple),near:measure(close,geometry,occluders,simple),yaw:round(yaw),pitch:round(pitch)}
}
const rowsOut=[...Array.from({length:143},(_,i)=>155+i),270.375,272.3125,297.5].sort((a,b)=>a-b).map(frameTest)

const data={...hashes,three:T.REVISION,maxTransform,maxSkinCheck,width,height,ss,rows:rowsOut}
writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(data)+'\n')

import {createRequire} from 'node:module'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
const T=process.env.THREE_CORE ? await import(process.env.THREE_CORE) :
  require(process.env.MODULES ? join(process.env.MODULES,'three') : 'three')
if(T.REVISION!=='188')throw Error('Expected Three.js r188')
import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const source = new URL('../../.dcc/movie/r08/wings/wings.glb', import.meta.url)
const hash = data => createHash('sha256').update(data).digest('hex')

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

const bytes = readFileSync(source)
const html = readFileSync(new URL('../../Senketsu-08.html',import.meta.url),'utf8')
const embedded = Buffer.from(html.match(/data-resource="wings">([^<]+)/)[1],'base64')
if (!embedded.equals(bytes)) throw Error('Viewer and local wing exports differ')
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
function samplePose(frame,step,base=0,depth=1){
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

const geometry=[]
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
    const entry=origin.clone().add(V(-2.55*sign,0,-31).multiplyScalar(.001*size))
    const foot=origin.clone().add(V(-20*sign,0,-36).multiplyScalar(.001*size))
    const end=origin.clone().add(V(-.020*sign*size,0,-.122))
    const base=rod('foot '+name,entry.clone().addScaledVector(entry.clone().sub(foot).normalize(),.0005*size),foot,.001*size)
    const rail=rod('rail '+name,foot,end,.001*size)
    links.push(base,rail)
    const index=side?7:3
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
      const socket=origin.clone().add(V(-20*sign*size,0,-depth).multiplyScalar(.001))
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
        mesh.node.name==='02 | Gorget '+link.node.name.at(-1)+suffix)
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
    if(rail&&same&&(a.node.name.startsWith('foot')||a.node.name.startsWith('arm')))joins.push(label)
    else distinct.add(label)
  }
  const projected=views.map(axis=>{
    const values=links.flatMap(l=>l.triangles.flatMap(t=>[t.a,t.b,t.c].map(p=>axis.dot(p)*1000)))
    return [round(Math.min(...values)),round(Math.max(...values))]
  })
  geometry.push([frame,links.map(l=>[l.node.name,mm(l.start).toArray(),mm(l.end).toArray(),l.radius*1000,l.tip*1000])])
  return {joints,joins,origins,interfaces,projected,bounds:bounds.map(round),unintended:[...distinct],attached:[...attached],maxRadius}
}
const rows=frames.map(frame=>{
  const {mount,...sample}=samplePose(frame,-36,-50,.5)
  const joints=mount.joints.map(({gap,length,pin,socket})=>({
    gap,length,relative:pin.map((n,i)=>round(n-socket[i]))
  }))
  return {...sample,mount:{...mount,joints}}
})
const data={...evidence,pins,rows}
writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(data)+'\n')
writeFileSync(new URL('../mechanism/links.json',import.meta.url),JSON.stringify(geometry))

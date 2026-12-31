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
function sample(frame,step,base=0){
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
  const hits=[]
  const lengths={bank:0,gorget:0,clasp:0}
  if(!step && !base){
    const original=hinge.original[(frame-155)*2]
    if(hinge.sha256!==hash(bytes)||original.frame!==frame||hinge.three!==T.REVISION)
      throw Error('Mismatched baseline')
    for(const [key,contact] of Object.entries(original.contacts)){
      const type=key.includes('/ 05')?'bank':key.includes('Gorget')?'gorget':'clasp'
      lengths[type]+=contact.lengthMM
    }
  } else for(const {a,b,type} of pairs) crossings(a,b,(t,u,p,q)=>{
    if(p.distanceTo(q)>0) hits.push(a.node.parent.name+' / '+b.node.parent.name)
    lengths[type]+=p.distanceTo(q)*scale(b.node)*1000
  })
  const edges=full?bounds():[]

  return {frame,pairs:[...new Set(hits)],bank:round(lengths.bank),gorget:round(lengths.gorget),clasp:round(lengths.clasp),edges:edges.map(e=>e.map(round))}
}
const frames=Array.from({length:286},(_,i)=>155+i/2)
const evidence={sha256:hash(bytes),three:T.REVISION,embeddedMatch:true,spanMM:round(span*1000),scale169:1.048,passes:[]}

const fold=frames.filter(f=>f>=282.5&&f<=290)
let full=false
function run(spacing,poses){
  const rows=poses.map(f=>sample(f,-spacing,-50))
  const contacts=rows.filter(row=>row.pairs.length)
  const result={spacing,offsets:[-50,-50-spacing,-50-2*spacing],rows}
  evidence.passes.push(result)
  console.log(spacing,poses.length,contacts.length,contacts[0]?.frame,contacts[0]?.pairs)

  return contacts.length
}
if(run(60,fold)!==16)throw Error('Control mismatch')
run(70,fold)
let lo=70,hi=80
while(hi-lo>.00101){
  const mid=+(0.5*(lo+hi)).toFixed(3)
  if(run(mid,fold))lo=mid
  else hi=mid
}
full=true
if(run(hi,frames))throw Error('Global failure')
run(70,frames)
run(72,frames)



writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(evidence)+'\n')

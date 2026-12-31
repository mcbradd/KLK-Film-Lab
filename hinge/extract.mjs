import {readFileSync, writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

const require = createRequire(import.meta.url)
const T = require(process.env.MODULES ? join(process.env.MODULES, 'three') : 'three')
const source = new URL('../../.dcc/movie/r07/wings/wings.glb', import.meta.url)
const hash = data => createHash('sha256').update(data).digest('hex')

function load(bytes, offset) {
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
      if (node.parent.name.includes('Bank')) {
        const bank = Number(node.parent.name.split(' ')[3])
        for (const v of vertices) {
          const weight = T.MathUtils.smoothstep(v.length(), .035, .075)
          v.z -= offset * .001 * (bank - 1) * (1 - weight)
        }
      }
      for (let j=0; j<ids.length; j+=3) {
        triangles.push(new T.Triangle(...[0,1,2].map(k => vertices[ids[j+k]])))
      }
    }
    meshes.push({node, tree: build(triangles)})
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
  return {meshes, pose(frame) {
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

function occluded(mesh,point,direction) {
  const inverse = mesh.node.matrixWorld.clone().invert()
  const view = new T.Ray(point.clone(),direction.clone()).applyMatrix4(inverse)
  const tolerance = .00001 / mesh.node.getWorldScale(new T.Vector3()).x
  function blocked(tree) {
    if (!view.intersectsBox(tree.bounds)) return false
    if (tree.children) return tree.children.some(blocked)
    return tree.triangles.some(t=>view.intersectTriangle(t.a,t.b,t.c,false,hit) &&
      hit.distanceTo(view.origin) > tolerance)
  }
  return blocked(mesh.tree)
}

const views = [[0,0,-1],[1,.25,-1],[-1,.25,-1]].map(v=>new T.Vector3(...v).normalize())
const round = v => +v.toFixed(5)
function sample(bytes,offset) {
  const {meshes,pose} = load(bytes,offset)
  // The exported coordinates use metres. The deployed collar has a unit
  // scale and the sweep has its 1.048 overshoot at frame 169.
  pose(169)
  const bank = meshes.find(mesh => mesh.node.parent.name === '05 | Bank 1 L')
  if (Math.abs(bank.node.getWorldScale(new T.Vector3()).x - 1.048) > .00001 ||
      Math.abs(bank.tree.bounds.max.x - .2852453) > .00001)
    throw Error('Unexpected wing scale or vertex units')
  const pairs = []
  for (const a of meshes) for (const b of meshes) {
    const bank = a.node.parent.name
    if (!bank.includes('Bank')) continue
    const other = b.node.parent.name
    if (other.includes('Bank') && bank >= other) continue
    const target = other.includes('Bank') ? other : b.node.name.split('.')[0]
    pairs.push({a,b,key:bank+' / '+target})
  }
  const samples = []
  for (let frame=155; frame<298; frame+=0.5) {
    pose(frame)
    const contacts = {}
    const inspect = [156.5,169,297.5].includes(frame)
    const visible = inspect ? views.map(()=>0) : null
    let tested = 0
    for (const {a,b,key} of pairs) {
      const toA = a.node.parent.matrixWorld.clone().invert().multiply(b.node.matrixWorld)
      const toB = b.node.parent.matrixWorld.clone().invert().multiply(b.node.matrixWorld)
      crossings(a,b,(t,u,p,q)=>{
        const item = contacts[key] ??= {segments:0,inside:0,outside:0,straddlingFace:0,maxMM:0,lengthMM:0}
        item.segments++
        const length = p.distanceTo(q)*b.node.getWorldScale(new T.Vector3()).x*1000
        item.lengthMM += length
        let straddles = false
        for (const [mesh,face,matrix] of [[a,t,toA],[b,u,toB]]) {
          if (!mesh.node.parent.name.includes('Bank')) continue
          const radii = [face.a,face.b,face.c].map(v=>v.length()*1000)
          if (Math.min(...radii)<40 && Math.max(...radii)>=40) straddles = true
          const start = p.clone().applyMatrix4(matrix)
          const end = q.clone().applyMatrix4(matrix)
          const nearest = new T.Line3(start,end).closestPointToPoint(new T.Vector3(),true,new T.Vector3())
          const far = Math.max(start.length(),end.length())*1000
          item.maxMM = Math.max(item.maxMM,far)
          if (nearest.length()<.040) item.inside++
          if (far>=40) item.outside++
        }
        if (straddles) item.straddlingFace++
        if (inspect && length > .0001) {
          tested++
          const point = p.clone().lerp(q,.5).applyMatrix4(b.node.matrixWorld)
          views.forEach((direction,i)=>{
            if (!meshes.some(mesh=>occluded(mesh,point,direction))) visible[i]++
          })
        }
      })
    }
    for (const item of Object.values(contacts)) {
      item.maxMM = round(item.maxMM)
      item.lengthMM = round(item.lengthMM)
    }
    samples.push({frame,contacts,visible,tested})
  }
  return samples
}
const bytes = readFileSync(source)
const html = readFileSync(new URL('../../Senketsu-07.html',import.meta.url),'utf8')
const embedded = Buffer.from(html.match(/data-resource="wings">([^<]+)/)[1],'base64')
if (!embedded.equals(bytes)) throw Error('Viewer and local wing exports differ')
const evidence = {sha256:hash(bytes),embeddedMatch:true,three:T.REVISION,
  original:sample(bytes,0),stagger:sample(bytes,10)}
writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(evidence)+'\n')


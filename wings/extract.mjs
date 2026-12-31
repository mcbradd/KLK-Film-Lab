import {readFileSync, writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

const require = createRequire(import.meta.url)
const T = require(process.env.MODULES ? join(process.env.MODULES, 'three') : 'three')
const source = new URL('../../.dcc/movie/r06/wings/wings.glb', import.meta.url)
const hash = data => createHash('sha256').update(data).digest('hex')

const cutoffMetres = 40 / 1000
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
  const meshes = []
  doc.nodes.forEach((n,i) => {
    const node = nodes[i]
    for (const child of n.children || []) node.add(nodes[child])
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
    const outer = triangles.filter(t=>[t.a,t.b,t.c].every(v=>v.length()>=cutoffMetres))
    meshes.push({node, tree:build(triangles), outer:outer.length?build(outer):null,
      triangles:triangles.length, retained:outer.length})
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

// Look for a finite edge piercing the other face, in both directions.
const ray = new T.Ray()
const hit = new T.Vector3()
function pierces(a,b) {
  for (const [start,end] of [[a.a,a.b],[a.b,a.c],[a.c,a.a]]) {
    ray.origin.copy(start)
    ray.direction.subVectors(end,start)
    if (ray.intersectTriangle(b.a,b.b,b.c,false,hit) &&
        hit.distanceToSquared(start) <= start.distanceToSquared(end)) return true
  }
  return false
}
function crossing(a,b,relative) {
  const box = new T.Box3()
  const triangle = new T.Triangle()
  function visit(left,right) {
    if (!box.copy(left.bounds).applyMatrix4(relative).intersectsBox(right.bounds)) return false
    if (left.children && (!right.children || left.bounds.getSize(hit).lengthSq() > right.bounds.getSize(hit).lengthSq()))
      return left.children.some(child => visit(child,right))
    if (right.children) return right.children.some(child => visit(left,child))
    for (const t of left.triangles) {
      triangle.copy(t)
      for (const p of [triangle.a,triangle.b,triangle.c]) p.applyMatrix4(relative)
      for (const u of right.triangles) if (pierces(triangle,u) || pierces(u,triangle)) return true
    }
    return false
  }
  return visit(a,b)
}

function extract() {
  const bytes = readFileSync(source)
  const html = readFileSync(new URL('../../Senketsu-06.html',import.meta.url),'utf8')
  const embedded = Buffer.from(html.match(/data-resource="wings">([^<]+)/)[1],'base64')
  if (!embedded.equals(bytes)) throw Error('Viewer and local wing exports differ')
  const {meshes,pose} = load(bytes)
  const pairs = []
  for (const a of meshes) for (const b of meshes) {
    const bank = a.node.parent.name
    if (!bank.includes('Bank')) continue
    const other = b.node.parent.name
    if (other.includes('Bank') && bank >= other) continue
    const target = other.includes('Bank') ? other : b.node.name.split('.')[0]
    pairs.push({a,b,key:bank+' / '+target})
  }
  const banks=meshes.filter(m=>m.node.parent.name.includes('Bank'))
  const count=field=>banks.reduce((sum,m)=>sum+m[field],0)
  const filter={cutoffMetres,bankTriangles:count('triangles'),retained:count('retained')}
  if(!filter.retained||filter.retained>=filter.bankTriangles)throw Error('Empty or ineffective cutoff')
  const samples = []

  for (let frame=155; frame<298; frame+=0.5) {
    pose(frame)
    const contacts = new Set()
    const distal = new Set()
    for (const {a,b,key} of pairs) {
      if (distal.has(key)) continue
      const relative = b.node.matrixWorld.clone().invert().multiply(a.node.matrixWorld)
      if (!contacts.has(key) && !crossing(a.tree,b.tree,relative)) continue
      contacts.add(key)
      if (a.outer && crossing(a.outer,b.tree,relative)) distal.add(key)
    }
    samples.push({frame, contacts:[...contacts], outer:[...distal]})
  }
  return {sha256:hash(bytes),embeddedMatch:true,three:T.REVISION,filter,samples}
}

writeFileSync(new URL('samples.mjs',import.meta.url),'export default '+JSON.stringify(extract())+'\n')

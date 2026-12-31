import input from './input.mjs'

const sub = (a,b) => a.map((x,i) => x-b[i])
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot = (a,b) => a.reduce((sum,x,i) => sum+x*b[i],0)
const edges = t => t.map((v,i) => sub(t[(i+1)%3],v))

function intersects(a,b,strict) {
  const u = edges(a), v = edges(b)
  const n = cross(u[0],u[1]), m = cross(v[0],v[1])
  // Face normals, edge pairs and in-plane axes for coplanar faces.
  const axes = [n,m,...u.flatMap(x => v.map(y => cross(x,y))),
                ...u.map(x => cross(n,x)),...v.map(y => cross(m,y))]
  return axes.every(axis => {
    const size = Math.hypot(...axis)
    if (size < 1e-10) return true
    const tolerance = (strict ? -1e-8 : 1e-8)*size
    const p = a.map(x => dot(x,axis)), q = b.map(x => dot(x,axis))
    return Math.min(...p)<=Math.max(...q)+tolerance && Math.min(...q)<=Math.max(...p)+tolerance
  })
}

function measure(weight) {
  const rows = input.frames.map(frame => {
    const delta = sub(frame.contact,frame.tip)
    const shift = delta.map(x => x*weight(frame))
    const count = (pairs,strict=false) => pairs.filter(([a,b]) =>
      intersects(a.map(p => p.map((x,i) => x+shift[i])),b,strict)).length
    return {gapMm:Math.hypot(...sub(delta,shift)), cuffPairs:count(frame.cuff), cuffCrossings:count(frame.cuff,true),
            leftHandPairs:count(frame.leftHand)}
  })
  return Object.fromEntries(Object.keys(rows[0]).map(key => [key,rows.map(r => r[key])]))
}

export function run() {
  const base = [[0,0,0],[2,0,0],[0,2,0]]
  const touch = [[0.5,0.5,0],[0.5,1,1],[1,0.5,1]]
  const crossing = [[0.5,0.5,-1],touch[1],touch[2]]
  if (!intersects(base,touch,false) || intersects(base,touch,true) ||
      !intersects(base,crossing,true)) {
    throw new Error('Triangle contact classification failed')
  }
  const authored = measure(() => 0)
  const hold = measure(() => 1)
  const release = measure(frame => frame.weight)
  if (release.gapMm[4] > 1e-6 || release.gapMm[16] !== authored.gapMm[16]) {
    throw new Error('Marker lock failed')
  }
  return {frames:input.frames.map((_,i) => i/4), authored, hold, release}
}

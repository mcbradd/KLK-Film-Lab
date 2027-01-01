const columns = 25
export const frames = 64
export const triangles = []
for (let i = 0; i < columns - 1; i++) {
  for (let row = 0; row < 2; row++) {
    const a = 3 * i + row
    triangles.push([a,a+3,a+1], [a+1,a+3,a+4])
  }
}

function pose(frame) {
  const t = frame * 2 * Math.PI / frames
  const yaw = .68 * Math.sin(t)
  const pitch = .35 * Math.cos(2*t)
  const blink = Math.sin(t/2) ** 6
  const positions = []
  for (let i = 0; i < columns; i++) {
    const x = (i - 12) * .5
    const curve = 1 - (x/6)**2
    const z = 52 + 1.4 * curve
    const edge = 18 + (2 - 4*blink) * curve
    for (const y of [edge, edge+.05, edge+1.25]) {
      const depth = z*Math.cos(yaw) - x*Math.sin(yaw)
      positions.push(x*Math.cos(yaw)+z*Math.sin(yaw),
        y*Math.cos(pitch)-depth*Math.sin(pitch),
        y*Math.sin(pitch)+depth*Math.cos(pitch))
    }
  }
  return positions
}

export function area(p, [a,b,c]) {
  const edge = v => [0,1,2].map(k => p[3*v+k] - p[3*a+k])
  const [x,y,z] = edge(b)
  const [u,v,w] = edge(c)
  return Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2
}

// One static mask for the entire clip. Mark all corners of each small triangle.
const selected = new Uint8Array(columns*3)
const reference = pose(0)
for (const tri of triangles) {
  if (area(reference,tri) < .04) {
    for (const vertex of tri) selected[vertex] = 1
  }
}
export const mask = new Uint8Array(Math.ceil(selected.length/8))
selected.forEach((flag,i) => { mask[i>>3] |= flag << (i%8) })

export function encode(points) {
  const base = new Int16Array(points.length)
  const residual = []
  points.forEach((mm,i) => {
    const units = Math.round(mm*1000)
    const coarse = Math.round(units/200)
    if (coarse < -32768 || coarse > 32767) throw Error('Position overflow')
    base[i] = coarse
    if (selected[Math.floor(i/3)]) residual.push(units - coarse*200)
  })
  return {base, residual:Int8Array.from(residual)}
}

export function decode({base,residual}, bits) {
  let offset = 0
  const points = Array.from(base,(value,i) => {
    const vertex = Math.floor(i/3)
    const marked = bits[vertex>>3] & (1 << (vertex%8))
    return (value*200 + (marked ? residual[offset++] : 0))/1000
  })
  if (offset !== residual.length) throw Error('Residual length mismatch')
  return points
}

export function sample(frame) {
  const source = pose(frame)
  const packet = encode(source)
  const coarse = Array.from(packet.base,v => v*.2)
  const corrected = decode(packet,mask)
  const rows = triangles.map(tri => ({
    original:area(source,tri), coarse:area(coarse,tri), corrected:area(corrected,tri)
  }))
  return {source,packet,coarse,corrected,rows}
}

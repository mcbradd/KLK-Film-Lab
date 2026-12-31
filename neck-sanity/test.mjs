const radians = degrees => degrees * Math.PI / 180
const add = (a,b) => a.map((x,i) => x + b[i])
const scale = (a,factor) => a.map(x => x * factor)
const sub = (a,b) => add(a,scale(b,-1))
const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u]
const dot = (a,b) => a.reduce((sum,x,i) => sum + x*b[i],0)
const unit = v => scale(v,1/Math.hypot(...v))
const angle = (a,b) => Math.acos(Math.max(-1,Math.min(1,dot(a,b)))) * 180 / Math.PI
const max = (a,b) => Math.max(a,b)
const round = n => Number(n.toFixed(6))

// Local frame in millimetres, +Y up, +Z towards the camera. Both bones pivot at zero.
function rotate([x,y,z],yaw,pitch) {
  const u = radians(yaw), v = radians(pitch)
  const height = y*Math.cos(v)-z*Math.sin(v)
  const depth = y*Math.sin(v)+z*Math.cos(v)
  return [x*Math.cos(u)+depth*Math.sin(u),height,depth*Math.cos(u)-x*Math.sin(u)]
}
function skin(v,weight,yaw,pitch) {
  const head = rotate(v,yaw,pitch)
  const neck = rotate(v,yaw*.35,pitch*.35)
  return add(scale(head,weight),scale(neck,1-weight))
}
const seam = [[0,14,48],[0,32,48]]
const points = [...seam,[-18,14,46],[18,14,46]]
const weights = [.3,.7,.3,.3]
const normal = [0,0,1]
const tangentMap = [.22,.08,Math.sqrt(1-.22**2-.08**2)]

// Reconstruct covectors from the two surface edges. Orthographic derivatives
// give the same normalized frame on this front-facing, nondegenerate patch.
function mappedNormal(edge,across,base,u,texel) {
  const basisU = scale(cross(edge,base),u)
  const basisV = cross(base,across)
  const factor = 1 / Math.max(Math.hypot(...basisU),Math.hypot(...basisV))
  const mapped = add(scale(basisU,texel[0]),scale(basisV,texel[1]))
  return unit(add(scale(mapped,factor),scale(base,texel[2])))
}
function sample(yaw,pitch,test) {
  function side(direction) {
    const index = direction===-1 ? 2 : 3
    const indices = [0,1,index]
    const extra = direction===1 && test==='weightDelta' ? .06 : 0
    const pose = indices.map(i => skin(points[i],weights[i]+extra,yaw,pitch))
    const n = unit(skin(normal,weights[0]+extra,yaw,pitch))
    const edge = sub(pose[1],pose[0])
    const x = scale(sub(pose[2],pose[0]),direction)
    const mirrored = direction===1 && ['mirrored','corrected','flat'].includes(test)
    const u = mirrored ? -1 : 1
    const texel = test==='flat' ? [0,0,1] : [...tangentMap]
    if (test==='corrected' && mirrored) texel[0] *= -1
    return {pose,n,mapped:mappedNormal(edge,x,n,u,texel)}
  }
  const a = side(-1), b = side(1)
  const seamGap = [0,1].map(i => Math.hypot(...sub(a.pose[i],b.pose[i]))).reduce(max)
  return [seamGap,angle(a.n,b.n),angle(a.mapped,b.mapped)]
}
export async function run() {
  const cases = ['baseline','mirrored','corrected','flat','weightDelta']
  const stats = {}
  for (const test of cases) {
    const rows = []
    for (let yaw=-45; yaw<=45; yaw+=5) {
      for (let pitch=-25; pitch<=25; pitch+=5) {
        rows.push(sample(yaw,pitch,test))
      }
    }
    const peak = i => round(rows.map(row => row[i]).reduce(max))
    stats[test] = {poses:rows.length,peakGapMm:peak(0),peakNormalDeg:peak(1),peakMappedDeg:peak(2)}
  }
  if (stats.mirrored.peakGapMm!==0 || stats.mirrored.peakMappedDeg<15 ||
      stats.corrected.peakMappedDeg>1 || stats.flat.peakMappedDeg>.00001 ||
      stats.weightDelta.peakGapMm<1) throw Error('The control cases no longer separate geometry and shading')
  return stats
}

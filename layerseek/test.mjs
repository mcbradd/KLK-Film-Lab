const round = n => Number(n.toFixed(6))
const clamp = n => Math.max(0, Math.min(1, n))
const dot = (a,b) => a.reduce((sum,x,i) => sum+x*b[i],0)
const sub = (a,b) => a.map((x,i) => x-b[i])

// Closest points on two bounded axes, including a point shoulder.
function distance(a,b,c,d) {
  const u = sub(b,a), v = sub(d,c), w = sub(a,c)
  const uu = dot(u,u), vv = dot(v,v), uv = dot(u,v)
  const uw = dot(u,w), vw = dot(v,w), det = uu*vv-uv*uv
  let s = det > 1e-10 ? clamp((uv*vw-vv*uw)/det) : 0
  const t = vv ? clamp((vw+uv*s)/vv) : 0
  s = clamp((uv*t-uw)/uu)
  return Math.hypot(...w.map((x,i) => x+s*u[i]-t*v[i]))
}

function gaps(frame, offset) {
  const turn = clamp((frame-2)/4)*2.4-1.2
  const bend = clamp((frame-3)/4)*0.7-0.35
  const root = [110*Math.sin(turn),110*Math.cos(turn),0]
  const joint = [root[0],root[1],120]
  const tip = [joint[0]+100*Math.sin(bend),joint[1],120+100*Math.cos(bend)]
  const hinge = [3,110+offset,142]
  const edge = [3+50*Math.sin(bend),hinge[1],142+50*Math.cos(bend)]
  const shoulder = [11,110+offset,213]
  return [
    Math.min(distance(root,joint,hinge,edge)-10,distance(joint,tip,hinge,edge)-8),
    Math.min(distance(root,joint,shoulder,shoulder)-14,distance(joint,tip,shoulder,shoulder)-12)
  ]
}

// Each endpoint travels at most 110*.6 + 100*.175 mm/frame.
// The collar adds 50*.175. Convex interpolation bounds the entire axes.
const speed = 92.25
function sweep(start,end,offset,layer) {
  let calls = 0
  function visit(a,b,depth) {
    calls++
    const middle = (a+b)/2
    const gap = gaps(middle,offset)[layer]
    if (gap <= 0) return 'hit'
    if (gap > speed*(b-a)/2+1e-9) return 'clear'
    if (depth === 12) return 'uncertain'
    const left = visit(a,middle,depth+1)
    if (left === 'hit') return left
    const right = visit(middle,b,depth+1)
    return right === 'clear' ? left : right
  }
  return {status:visit(start,end,0),calls}
}

function audit(offset,layer) {
  const windows = Array.from({length:64},(_,i) => [i/8+.03125,i/8+1.03125])
  function evaluate([a,b]) {
    const ends = [a,b].map(t => gaps(t,offset)[layer])
    const result = sweep(a,b,offset,layer)
    return {ends,...result}
  }
  const forward = windows.map(evaluate)
  const reverse = windows.slice().reverse().map(evaluate).reverse()
  const shuffled = Array.from({length:64},(_,i) => (i*37)%64)
  for (const i of shuffled) {
    const expected = JSON.stringify(forward[i])
    if (expected !== JSON.stringify(reverse[i]) || expected !== JSON.stringify(evaluate(windows[i])))
      throw Error('Seek changed results')
  }
  let hits=0, discreteMisses=0, uncertain=0, falseAlerts=0, peakCalls=0, calls=0
  let minGap=Infinity, firstMiss=null
  for (const [i,[a]] of windows.entries()) {
    const result = forward[i]
    const samples = Array.from({length:1025},(_,j) => gaps(a+j/1024,offset)[layer])
    const minimum = Math.min(...samples)
    minGap = Math.min(minGap,minimum)
    calls += result.calls
    peakCalls = Math.max(peakCalls,result.calls)
    if (result.status === 'uncertain') uncertain++
    if (minimum > 0 && result.status !== 'clear') falseAlerts++
    if (minimum > 0) continue
    hits++
    if (result.status === 'clear') throw Error('Swept miss')
    if (Math.min(...result.ends) > 0) {
      discreteMisses++
      firstMiss ??= {start:a,ends:result.ends.map(round),minimum:round(minimum)}
    }
  }
  return {hits,discreteMisses,uncertain,falseAlerts,peakCalls,calls,minGap:round(minGap),firstMiss}
}

export function run() {
  const cases = [0,9.95,10,12,40].map(offset => ({
    offset,collar:audit(offset,0),shoulder:audit(offset,1)
  }))
  if (!cases[0].collar.discreteMisses || !cases[0].shoulder.discreteMisses ||
      cases[4].collar.hits || cases[4].shoulder.hits) throw Error('Control failed')
  return {fps:24,windows:64,referenceSteps:1024,speed,cases}
}

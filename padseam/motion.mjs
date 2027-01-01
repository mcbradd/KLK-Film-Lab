/** Cross sections in millimetres. Each column gives x, lower y, upper y.
 * Join adjacent columns with straight edges, then extrude from -16 to +16.
 */
export const views={front:[0,0],oblique:[-37,14],back:[180,0],reset:[6,2]}
export const last=48, depth=32
export function compression(frame) {
  const t=Math.min(1,frame/20,(last-frame)/20)
  return t*t*(3-2*t)
}
function round(d) {
  return d>=6 ? 0 : 6-Math.sqrt(36-(6-d)**2)
}
function recess(x) {
  return 12*Math.max(0,1-Math.abs(x)/20)**2
}
export function sections(frame,weight=1) {
  const p=compression(frame), scale=1-.2*p
  const split=6*(1-p), rise=7*(1-p)
  const cap=[], right=[]
  for(let x=-42;x<=42;x++) {
    const edge=round(42-Math.abs(x))
    cap.push([x,rise+edge*scale-weight*p**3*recess(x),rise+(30-edge)*scale])
  }
  for(let x=0;x<=50;x++) {
    right.push([x+split,-rise-(30-round(Math.min(x,50-x)))*scale,
      -rise-round(50-x)*scale-recess(x)])
  }
  const left=right.map(([x,a,b])=>[-x,a,b]).reverse()
  return [cap,left,right]
}
// Exact signed vertical clearance of the piecewise linear strips.
// Test the union of both sets of breakpoints including the overlap endpoints.
function at(strip,x,index) {
  const t=x-strip[0][0]
  const i=Math.min(strip.length-2,Math.max(0,Math.floor(t)))
  return strip[i][index]+(strip[i+1][index]-strip[i][index])*(t-i)
}
export function measure([cap,left,right]) {
  let min=Infinity, gap=0
  for(const strip of [left,right]) {
    const a=Math.max(strip[0][0],cap[0][0]), b=Math.min(strip.at(-1)[0],cap.at(-1)[0])
    for(const [x] of [...strip,...cap]) {
      if(x<a || x>b) continue
      const d=at(cap,x,1)-at(strip,x,2)
      min=Math.min(min,d)
      if(Math.abs(x)<=20) gap=Math.max(gap,d)
    }
  }
  return {min,gap,split:right[0][0]-left.at(-1)[0]}
}

// At peak the surfaces have matching x stations. For each column on the
// near face, intersect the vertical intervals along the full ray. Endpoints
// and integer x crossings are sufficient because each strip is piecewise linear.
export function sightArea([cap,left,right],[yaw,pitch],columns) {
  const a=yaw*Math.PI/180, b=pitch*Math.PI/180
  const dx=-depth*Math.sin(a)/Math.abs(Math.cos(a))
  const dy=-depth*Math.tan(b)/Math.abs(Math.cos(a))
  const width=40/columns
  let area=0
  for(let j=0;j<columns;j++) {
    const x0=-20+width*(j+.5), x1=x0+dx
    if(Math.abs(x1)>20) continue
    let lo=-Infinity, hi=Infinity
    function intersect(x,t) {
      lo=Math.max(lo,at(x<0?left:right,x,2)-dy*t)
      hi=Math.min(hi,at(cap,x,1)-dy*t)
    }
    intersect(x0,0)
    intersect(x1,1)
    for(let x=Math.ceil(Math.min(x0,x1));x<Math.max(x0,x1);x++) intersect(x,(x-x0)/dx)
    area+=width*Math.max(0,hi-lo)
  }
  return area
}

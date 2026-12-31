import data from './samples.mjs'
import captured from './rendered.mjs'

const round=n=>+n.toFixed(4)
const change=v=>100*(v[2]+v[3])/(v[0]+v[1]-v[4])
const median=values=>{
  const a=values.slice().sort((x,y)=>x-y)
  return round((a[15]+a[16])/2)
}
export function run(){
  const {rows,reveal,refinement,...meta}=data
  if(rows.length!==96||reveal.length!==96||refinement.length!==4||meta.three!=='188')
    throw Error('Incomplete projection set')
  const cuts=[101,155,298].map(frame=>{
    const group=rows.filter(r=>r[0]===frame)
    const top=group.reduce((a,b)=>change(a[3])>change(b[3])?a:b)
    return {frame,views:group.length,medianChangePct:median(group.map(r=>change(r[3]))),
      medianControlPct:median(group.map(r=>change(r[4]))),peakChangePct:round(change(top[3])),
      peakTilt:top[1],peakYaw:top[2],maxWingOutsidePx:Math.max(...group.map(r=>r[3][5]))}
  })
  const wingSamples=[155,156.5,169,285,297.5,297.9375].map(frame=>{
    const group=reveal.filter(r=>r[0]===frame)
    return {frame,views:group.length,minimumOutsidePx:Math.min(...group.map(r=>r[2])),
      maximumOutsidePx:Math.max(...group.map(r=>r[2])),maximumInsidePx:Math.max(...group.map(r=>r[3]))}
  })
  const resolutionCheck=refinement.map(([frame,tilt,yaw,cut])=>{
    const base=rows.find(r=>r[0]===frame&&r[1]===tilt&&r[2]===yaw)
    return {frame,tilt,yaw,coarsePct:round(change(base[3])),finePct:round(change(cut)),
      deltaPoints:round(Math.abs(change(base[3])-change(cut)))}
  })
  if(captured.captures!==36||captured.rows.length!==9||captured.width!==1920||
    captured.height!==1080||new Set(captured.rows.map(r=>r.cut+' / '+r.view)).size!==9||
    captured.rows.some(r=>!r.motion.over12||r.repeat.over12))throw Error('Incomplete rendered comparisons')
  const rendered={...captured,rows:captured.rows.map(r=>({
    ...r,changeToControlRatio:round(r.switch.over12/r.motion.over12)
  }))}
  return {...meta,cuts,wingSamples,resolutionCheck,rendered}
}

import {simulate, fps} from './solve.mjs'
export function run(){
  const frames=simulate(),fine=simulate(24)
  const degrees=x=>+(x*180/Math.PI).toFixed(2)
  let change=0,clamp=0
  frames.forEach(([,strip],f)=>strip.forEach((angle,i)=>{
    change=Math.max(change,Math.abs(angle-fine[f][1][i]))
    if(i===0||i===strip.length-1)clamp=Math.max(clamp,Math.abs(angle))
  }))
  const trials=[17,25,33,41,49,57,65].map(i=>{
    const row=frames.map(([,strip])=>strip[i])
    const peak=Math.max(...row),frame=row.indexOf(peak)
    const local=Math.max(...frames.map(([patch])=>patch[i]))
    return {station:i,frame,peakDeg:degrees(peak),localPeakDeg:degrees(local)}
  })
  return {fps,trials,halvedStepChangeDeg:degrees(change),clampDeg:degrees(clamp)}
}

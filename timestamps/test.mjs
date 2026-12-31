const round=n=>+n.toFixed(3)
export const stats=rows=>{
 const valid=rows.filter(r=>r[2]>0&&r[3]>0)
 const summarize=values=>{
  if(!values.length)return null
  const a=[...values].sort((x,y)=>x-y),p=f=>round(a[Math.ceil(a.length*f)-1])
  return {p50:p(.5),p95:p(.95),peak:p(1)}
 }
 const at=([now,time,sample,wall])=>sample+now-wall
 const settled=valid.slice(20)
 return {samples:rows.length,missing:rows.length-valid.length,
  repeats:valid.filter((r,i)=>i&&valid[i-1][2]===r[2]).length,
  lag:summarize(settled.map(r=>r[1]-at(r))),age:summarize(settled.map(r=>r[0]-r[3])),
  firstLag:valid.length?round(valid[0][1]-at(valid[0])):null,
  backwards:valid.filter((r,i)=>i&&at(r)<at(valid[i-1])-.001).length}
}
export async function run(){
 const d=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 return {browser:d.browser,runs:d.runs.map(r=>({
  hint:r.hint,sampleRate:r.sampleRate,baseMS:round(r.baseMS),outputMS:round(r.outputMS),
  pauseMS:round(r.end[0]-r.pause[0]),clockAdvance:round(r.end[1]-r.pause[1]),
  initial:stats(r.initial),resumed:stats(r.resumed)
 }))}
}

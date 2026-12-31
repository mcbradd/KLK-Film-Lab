import data from './input.mjs'
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
function descriptor({points:p}){
 const names=Object.keys(p).sort()
 const scale=dist(p.Head,p.Hips)
 const lengths=names.flatMap((a,i)=>names.slice(i+1).map(b=>dist(p[a],p[b])/scale))
 return {names,lengths}
}
export function run(){
 const source=descriptor(data.Studio)
 return Object.entries(data).map(([name,d])=>{
  const {names,lengths}=descriptor(d)
  if(names.join()!==source.names.join())throw Error('Different joint names')
  const deltas=lengths.map((x,i)=>Math.abs(x-source.lengths[i])).sort((a,b)=>a-b)
  return {name,triangles:d.triangles,sameBytes:d.sha===data.Studio.sha,pairs:deltas.length,
   medianPct:(deltas[1039]+deltas[1040])*50,p95Pct:deltas[Math.ceil(.95*deltas.length)-1]*100,peakPct:deltas.at(-1)*100}
 })
}

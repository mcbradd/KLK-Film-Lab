export async function run(){
 const load=async k=>(await fetch(new URL(k+'.json',import.meta.url))).json()
 const [{rows,build,total},views,active]=await Promise.all(['compare','views','trace'].map(load))
 if(rows.length!==4323||active.rows.length!==1441||build!==active.build||views.builds[0].sha!==build||views.errors.length)throw Error('Unmatched capture')
 const percentile=(a,p)=>a.sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]
 const summary=[0,1].map(j=>{
  const run=views.builds[j]
  const times=run.trace.slice(1).map((r,i)=>r[0]-run.trace[i][0])
  const turn=run.trace.slice(1).reduce((d,r,i)=>d+(r[2]-run.trace[i][2]+540)%360-180,0)
  const heights=rows.map(r=>r[4+j])
  const gaps=rows.map(r=>r[2+j])
  if(turn<358||run.trace.at(-1)[1]!==360||run.views.length!==9)throw Error('Incomplete turn')
  return {medianHeight:percentile([...heights],.5),minHeight:Math.min(...heights),
   minMarginMM:+(1000*Math.min(...gaps)).toFixed(3),catchHeight:heights[60],
   sweep:+turn.toFixed(2),p95:+percentile(times,.95).toFixed(2),peak:+Math.max(...times).toFixed(2),
   maxDirectedDelta:Math.max(...run.directed.map(r=>r[1]))}
 })
 const {probes,loops}=await load('mixed')
 const mixed=probes.flatMap(r=>r.slice(1))
 if(mixed.length!==1086||loops.length!==1274)throw Error('Missing supplemental checks')
 const lower=rows.filter(r=>r[5]<r[4]).length
 if(rows.some(([f,g],i)=>f!==i%1441/4||g!==[1,0,.5][Math.floor(i/1441)]))throw Error('Sample grid mismatch')
 return {mixed:{samples:mixed.length,marginMM:Math.min(...mixed)},held:{samples:loops.length,marginMM:Math.min(...loops.map(r=>r[2]))},total,samples:rows.length,lower,summary,
   visibleVertices:active.total,maxRequiredFraction:Math.max(...active.rows.map(r=>Math.max(...r.slice(5))/r[1]))}
}

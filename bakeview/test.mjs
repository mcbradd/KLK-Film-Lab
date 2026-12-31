const median=values=>{
 const a=[...values].sort((x,y)=>x-y)
 return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
}
const ms=v=>Number(v.toFixed(5))
export async function run(){
 const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const trials=t.runs.map((r,i)=>{
  const gpu=r.gpu.stats.filter(s=>s.gpuMS!==null).map(s=>s.gpuMS)
  const gaps=r.rows.slice(1).map((p,i)=>p[0]-r.rows[i][0])
  const cpu=r.rows.map(p=>p[2]-p[1])
  if(!r.gpu.extension||!gpu.length||r.rows[0][3]>=297||r.rows.at(-1)[3]<304)throw Error('Incomplete warm pass')
  return {pair:Math.floor(i/2)+1,name:r.name,callbacks:r.rows.length,gpuSamples:gpu.length,
   peakGapMS:ms(Math.max(...gaps)),late:gaps.filter(n=>n>1000/24).length,
   cpuMedianMS:ms(median(cpu)),gpuMedianMS:ms(median(gpu)),gpuPeakMS:ms(Math.max(...gpu)),
   heldMedianMS:ms(median(r.prep))}
 })
 const captures=t.captures.map(c=>({view:c.view,frame:c.frame,changed:c.original.changed,
   gt10:c.original.gt10,revisedChanged:c.revised?.changed??null,
   revisedGT10:c.revised?.gt10??null,revisedPeak:c.revised?.peak??null}))
 const tail=t.scrub.filter(r=>r.frame>=300)
 if(tail.some(r=>r.maxMM!==0||r.weightMax!==0)||captures.some(c=>c.frame===300&&c.changed!==0))throw Error('End key mismatch')
 return {actorSHA:t.actorSHA,originalSHA:t.originalSHA,chrome:t.chrome,resolution:[1920,1080],
  maxMM:Number(Math.max(...t.scan).toFixed(7)),samples:t.scan.length,scrubs:t.scrub.length,
  endKeyChecks:tail.length,captures,trials}
}

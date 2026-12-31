const round=x=>Number(x.toFixed(4))
function median(v){
 const a=[...v].sort((x,y)=>x-y)
 return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
}
export async function run(){
 const t=await (await fetch(new URL('./metrics.json',import.meta.url))).json()
 const views=t.held.map(v=>({yaw:v.yaw,frame:v.frame,contextPeak:v.contextPeak,fullPixels:v.fullPixels,
    edgePixels:v.edgePixels,originalFull:v.triple.full,guardFull:v.guard.full,guardPeak:v.guard.fullPeak,
    edgeGT10:v.guard.edgeGT10,edgePeak:v.guard.edgePeak,
    tripleExterior:v.triple.exteriorGT10,guardExterior:v.guard.exteriorGT10}))
 const trials=t.runs.map(r=>{
   const gpu=r.rows.map(row=>row.gpuMS).filter(x=>x!==null)
   const gaps=r.rows.slice(1).map((row,i)=>row.ts-r.rows[i].ts)
   if(r.context.stencil!==(r.mode==='enabled')||r.context.bits>0!==r.context.stencil)throw Error('Invalid stencil state')
   return {name:r.name,mode:r.mode,yaw:r.yaw,rep:r.rep,callbacks:r.rows.length,
     gpuMedianMS:round(median(gpu)),peakGapMS:round(Math.max(...gaps)),late:gaps.filter(n=>n>1000/24).length}
 })
 return {chrome:t.chrome,resolution:[1920,1080],views,trials}
}

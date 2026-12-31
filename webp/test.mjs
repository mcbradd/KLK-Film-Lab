export async function run(){
 const d=await (await fetch(new URL('./result.json',import.meta.url))).json()
 const groups=[false,true].map(webp=>{
  const a=d.runs.filter(r=>r.webp===webp),v=a.flatMap(r=>r.views)
  return {webp,medianLocalMs:a.map(r=>r.loadMs).sort((a,b)=>a-b)[1],views:v.length,identical:v.filter(x=>!x[3]).length,worstChannelDelta:Math.max(...v.map(x=>x[2])),maxPixelsChanged:Math.max(...v.map(x=>x[3]))}
 })
 return {savedBytes:d.original-d.candidate,groups,errors:d.errors}
}

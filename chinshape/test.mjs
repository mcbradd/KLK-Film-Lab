export async function run(){
  const rows=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  const result={}
  for(const row of rows){
    const {name,poses,checks,...values}=row
    if(poses.length!==1441 || checks.length!==7)throw new Error('Incomplete scan')
    const peakPct=Math.max(...poses.map(r=>r.peakPct))
    if(peakPct!==values.peakPct)throw new Error('Peak mismatch')
    result[name]={...values,crossings:checks.reduce((s,r)=>s+r.crossings,0)}
  }
  return {frames:1441,checks:7,variants:result}
}

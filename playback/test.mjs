export async function run(){
 const {rows,runs}=await (await fetch(new URL('./result.json',import.meta.url))).json()
 return {passes:runs.map(r=>{
 const a=r.rows.map(x=>x[1]).sort((a,b)=>a-b)
 return {samples:a.length,p95:a[Math.ceil(.95*a.length)-1],overBudget:a.filter(x=>x>1000/24).length}
 }),differentCaptures:rows.filter((r,i)=>r.yaw===360&&rows[i-4].hash!==r.hash).map(r=>r.frame)}
}

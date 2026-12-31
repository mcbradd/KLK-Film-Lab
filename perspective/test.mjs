export async function run() {
  const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const stats=values=>{
    const sorted=[...values].sort((a,b)=>a-b)
    const n=sorted.length
    return {median:(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2,maximum:sorted[n-1]}
  }
  return [0,150].flatMap(yaw=>[24,44].map((radius,i)=>{
    const rows=t.rows.filter(row=>row.yaw===yaw&&row.supersample===4).map(row=>row.views[i])
    const fineFrame33=t.rows.find(row=>row.yaw===yaw&&row.supersample===8).views[i]
    const keys=Object.keys(rows[0]).filter(k=>k!=='radius')
    return {yaw,radius,frames:rows.length,stats:Object.fromEntries(keys.map(key=>[key,stats(rows.map(row=>row[key]))])),fineFrame33}
  }))
}

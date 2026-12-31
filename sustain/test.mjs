export async function run(){
 const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 return data.map(({build,mode,rows})=>{
  const dt=rows.slice(1).map((r,i)=>[r[0]-rows[i][0],r[2],rows[i][1]])
  function stats(lo=0,hi=361){
   const v=dt.filter(r=>r[1]>=lo&&r[1]<hi).map(r=>r[0]).sort((a,b)=>a-b)
   return {intervals:v.length,p50:v[Math.ceil(.5*v.length)-1]/1000,p95:v[Math.ceil(.95*v.length)-1]/1000,max:v.at(-1)/1000,over50:v.filter(x=>x>50000).length}
  }
  return {build,mode,inputs:rows.at(-1)[6],end:rows.at(-1)[2],full:stats(),
   opening:stats(0,120),middle:stats(120,240),final:stats(240,361),
   stalls:dt.filter(r=>r[0]>50000).map(([us,frame,prior])=>({frame,ms:us/1000,priorCallbackMS:prior/1000}))}
 })
}

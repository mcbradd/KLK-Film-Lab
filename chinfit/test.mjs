import d from './samples.mjs'
export function run(){
 const names=['Original','Open','Limit 12','Limit 25']
 const base=d.samples[0][1]
 const trials=d.samples.map(([rows,edges],k)=>{
  if(rows.length!==1441||edges.length!==d.edges)throw Error('Grid mismatch')
  const peak=j=>{
   const value=Math.max(...rows.map(r=>r[j]))
   return {value,frame:rows.findIndex(r=>r[j]===value)/4}
  }
  const sorted=[...edges].sort((a,b)=>a-b)
  return {name:names[k],peak:peak(0),core:peak(1),move:peak(2),p95:sorted[Math.floor(.95*(edges.length-1))],
   above:edges.filter(v=>v>100).length,newAbove:edges.filter((v,i)=>v>100&&base[i]<=100).length,
   worstIncrease:Math.max(...edges.map((v,i)=>v-base[i])),minArea:Math.min(...rows.map(r=>r[3])),
   normalEvents:rows.reduce((a,r)=>a+r[4],0)}
 })
 return {edges:d.edges,triangles:d.triangles,locations:d.locations,records:d.records,replayMM:d.replayMM,trials}
}

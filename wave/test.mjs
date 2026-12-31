import evidence from './samples.mjs'
import timing from './timing.mjs'
export function run(){
 const {layouts,resolution}=evidence
 const directions=evidence.directions.map(v=>v.map(x=>x||0))
 if(directions.length!==2056||timing.length!==977)throw Error('Sample grid')
 const columns=['smallestHalfWidth','largestHalfWidth','minimumReach','degrees','diskFraction']
 const results={}
 for(const [name,rows] of Object.entries(layouts)){
  if(rows.length!==directions.length||rows.some(r=>r.length!==5||r.some(v=>!Number.isFinite(v))))throw Error('Projection')
  const summary=Object.fromEntries(columns.map((key,i)=>{
   const a=rows.map(r=>r[i]).sort((a,b)=>a-b)
   return [key,{min:a[0],median:(a[1027]+a[1028])/2,max:a.at(-1)}]
  }))
  results[name]={rows,summary,resolution:resolution[name],fullViews:rows.filter(r=>r[3]===360).length,collapsed:rows.filter(r=>r[2]<.1).length}
 }
 const pulses=[298,303,308].map(start=>{
  const rows=timing.filter(r=>r[0]>=start&&r[0]<start+14.4).map(([frame,nova,front,rear])=>{
   const age=(frame-start)/14.4
   const radius=(.3+10*Math.sqrt(age))/10.3
   const opacity=.9*(1-age*age)*nova
   return [frame,radius,opacity*front,opacity*rear]
  })
  const window=i=>{
   const selected=rows.filter(r=>r[1]>=.5&&r[i]>=.18)
   return selected.length?[selected[0][0],selected.at(-1)[0]]:null
  }
  return {start,front:window(2),rear:window(3),peakFront:Math.max(...rows.map(r=>r[2])),peakRear:Math.max(...rows.map(r=>r[3])),rows}
 })
 return {triangles:1152,directions,columns,results,pulses,timingColumns:['frame','radiusFraction','frontOpacity','rearOpacity']}
}

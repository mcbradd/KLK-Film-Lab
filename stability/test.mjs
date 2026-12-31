import series from './samples.mjs'
export function run(){
 if(series.length!==3||series.some(s=>s.rows.length!==19))throw Error('Grid')
 const [a,b]=series
 const base=a.center.map((v,j)=>v-b.center[j])
 const pair=[]
 for(const [i,x] of a.rows.entries()){
  const y=b.rows[i]
  if(x.frame!==36+i||y.frame!==x.frame)throw Error('Clock')
  if(Math.min(x.score,y.score)<.7)continue
  const line=base.map((v,j)=>v+x.offset[j]-y.offset[j])
  const angle=(Math.atan2(line[1],line[0])-Math.atan2(base[1],base[0]))*180/Math.PI
  pair.push([x.frame,angle,Math.hypot(...line)/Math.hypot(...base)-1])
 }
 const tracks=series.map(({center,rows})=>{
   const accepted=rows.filter(r=>r.score>=.7)
   return {center,accepted:accepted.length,maxShift:Math.max(...accepted.map(r=>Math.hypot(...r.offset))),rows}
 })
 const angularMax=Math.max(...pair.map(r=>Math.abs(r[1])))
 const scaleMax=Math.max(...pair.map(r=>Math.abs(r[2])))
 return {tracks,pair,angularMax,scaleMax}
}

import samples from './samples.mjs'
export function run(){
 const {rows,texture}=samples
 const frames=[10,48]
 const transitions=frames.map(frame=>{
  const set=rows.filter(r=>r.frame===frame).sort((a,b)=>a.yaw-b.yaw)
  if(set.length!==19||set.some(r=>r.first.reduce((a,b)=>a+b,0)+r.clear!==635))throw Error('Ray count')
  const onset=set.findIndex(r=>r.blocked[1]>0)
  const full=set.findIndex(r=>r.blocked[1]===635)
  const range=i=>[set[i-1].yaw,set[i].yaw]
  const hit=set.at(-1)
  if(hit.first[1]!==635||hit.closest[2]!==635||range(onset)[1]-range(onset)[0]>.008||range(full)[1]-range(full)[0]>.008)throw Error('Attribution')
  return {frame,onset:range(onset),full:range(full)}
 })
 return {samples:635,parts:['gaze','portrait','strands'],texture,transitions,rows}
}

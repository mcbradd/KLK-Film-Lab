import grid from './samples.mjs'
import prior from '../lids/samples.mjs'
export const score=([r,l])=>Math.min(r/635,l/546)
export const floor=grid[0][1].map((_,i)=>Math.min(...grid.filter(r=>r[0]!==63).map(r=>score(r[1][i]))))
export function margin(i){
 const y=i%72,x=Math.floor(i/72)
 if(x<2||x>10)return null
 let m=1
 for(let row=x-2;row<=x+2;row++)for(let col=y-2;col<=y+2;col++)m=Math.min(m,floor[row*72+(col+72)%72])
 return m
}
export function run(){
 let matched=0
 for(const [frame,rows] of grid){
  if(rows.length!==936||rows.some(([r,l])=>r<0||r>635||l<0||l>546))throw Error('Invalid samples')
  for(const [,yaw,,head] of prior.rows.filter(r=>r[0]===frame)){
   const [r,l]=rows[468+yaw/5]
   if(r!==head[0]||l!==head[3])throw Error('Cross-check failed')
   matched++
  }
 }
 const windows=floor.map((_,i)=>({yaw:(i%72-36)*5,pitch:(Math.floor(i/72)-6)*5,min:margin(i)})).filter(r=>r.min!==null)
 windows.sort((a,b)=>b.min-a.min||Math.hypot(a.yaw,a.pitch)-Math.hypot(b.yaw,b.pitch))
 return {frames:grid.map(r=>r[0]),matched,poses:grid.length*936,closed:grid.find(r=>r[0]===63)[1].filter(([r,l])=>r||l).length,
  best:windows[0],front:margin(468),tied:windows.filter(w=>w.min===windows[0].min).length,
  level:floor.slice(432,504),open:floor.filter(v=>v>=.5).length}
}

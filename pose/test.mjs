import runs from './samples.mjs'
export function run(){
 return Object.entries(runs).map(([name,rows])=>{
  const step=Number(name.match(/\d+$/)[0])
  if(rows.some((r,i)=>r.frame!==i/step||r.pairs+r.added-r.removed!==r.remaining||r.hand!==0))throw Error('Invalid sample')
  return {name,step,samples:rows.length,addedSamples:rows.filter(r=>r.added>0).length,
   addedPairs:rows.reduce((s,r)=>s+r.added,0),removedPairs:rows.reduce((s,r)=>s+r.removed,0),
   reversed:rows.reduce((s,r)=>s+r.reversed,0),higherStrain:rows.filter(r=>r.after>r.before).length,
   moreOpposed:rows.filter(r=>r.normalDelta>0).length,
   peakBefore:Math.max(...rows.map(r=>r.before)),peakAfter:Math.max(...rows.map(r=>r.after))}
 })
}

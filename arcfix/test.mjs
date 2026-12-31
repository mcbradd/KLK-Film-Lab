import samples from './samples.mjs'
export function run(){
 const out={}
 for(const [key,rows] of Object.entries(samples)){
  if(rows.length!==513||rows.some((r,i)=>r[0]!==298+i/256||r.length!==16||!r.every(Number.isFinite)))throw Error('Invalid timeline')
  const max=(k,j)=>Math.max(...rows.map(r=>r[k]-(j===undefined?0:r[j])))
  const sum=k=>rows.reduce((a,r)=>a+r[k],0)
  out[key]={count:rows.length,atSwitch:rows[0].slice(8,12),nextFrame:rows[256].slice(8,12),peakMM:max(12),endMM:rows.at(-1)[12],
   newPairs:sum(3),removedPairs:sum(4),maxAddedLengthMM:max(2,1),largestOriginalMM:max(1),largestRevisedMM:max(2),
   minCosine:Math.min(...rows.map(r=>r[5])),areaMin:Math.min(...rows.map(r=>r[6])),areaMax:max(7),
   peakP95Rise:max(9,8),mostEdgeRise:max(15),newOpposed:sum(13),handMM:max(14)}
 }
 return out
}

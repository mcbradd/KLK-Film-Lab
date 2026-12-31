import evidence from './samples.mjs'

const round=n=>+n.toFixed(5)
const mean=values=>round(values.reduce((s,n)=>s+n,0)/values.length)
export function run(){
  const {rows,...meta}=evidence
  if(rows.length!==2882||rows.some((r,i)=>r[0]!==Math.floor(i/2)/4||r[1]!==i%2)||
    meta.maxAnkleError>1e-7)throw Error('Timing or ankle mismatch')
  const support=rows.filter(r=>r[3]===0)
  const active=rows.filter(r=>r[4][0][0]!==null)
  const measure=(i,j)=>{
    const pending=support.map(r=>r[4][i][j])
    const maximum=k=>Math.max(...pending.map(x=>x[k]))
    return {missesBeyond10MM:pending.filter(x=>x[0]>10).length,maxDistanceMM:maximum(0),
      meanPatchCoverage:mean(pending.map(x=>x[1])),maxProjectedGapMM:maximum(3),
      minProjectedHeightMM:Math.min(...pending.map(x=>x[4]))}
  }
  const variants=['ankle','sole','smoothed','bounded','constrained'].map((name,i)=>{
    const speeds=[]
    for(let j=2;j<rows.length;j++){
      const a=rows[j-2],b=rows[j]
      if(a[2]!==b[2]||a[3]!==0||b[3]!==0)continue
      const distance=Math.hypot(...a[5][i].map((v,k)=>v-b[5][i][k]))
      speeds.push(distance*.096)
    }
    return {name,meanSpeedMps:mean(speeds),peakSpeedMps:round(Math.max(...speeds)),
      lights:[0,1,2].map(j=>measure(i,j))}
  })
  const fade=active.filter(r=>r[4][0][0][5]<1)
  return {...meta,poses:rows.length/2,supportSamples:support.length,activeSamples:active.length,
    fadingSamples:fade.length,hiddenSamples:rows.length-active.length,variants}
}

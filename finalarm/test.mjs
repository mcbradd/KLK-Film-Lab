import samples from './samples.mjs'
export function run(){
  const {ids,poses,edges,handVertices,baselinePairs,scales,rows}=samples
  if(poses!==497||edges!==84||ids.length!==6||rows.length!==scales.length)throw Error('Unexpected sample grid')
  const trials=rows.map((r,i)=>{
    if(r.handMM!==0||r.peakMM>6||r.weights.some((v,j)=>Math.abs(v-[1,1,-1,-1,1,1][j]*.1*scales[i])>1e-10))throw Error('Invalid transfer')
    return {scale:scales[i],...r,weights:r.weights.map(v=>v||0),pass:r.new===0&&r.negative===0&&r.worstRise<=0}
  })
  const safe=trials.filter(t=>t.pass&&t.scale>0).sort((a,b)=>b.scale-a.scale)[0]
  const improvement=safe.p95.map((v,i)=>trials[0].p95[i]-v)
  return {ids,poses,edges,handVertices,baselinePairs,trials,safeScale:safe.scale,improvement}
}

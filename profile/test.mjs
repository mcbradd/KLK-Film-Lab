export async function run() {
  const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const median=values=>{
    const arr=[...values].sort((a,b)=>a-b)
    return (arr[Math.floor((arr.length-1)/2)]+arr[Math.floor(arr.length/2)])/2
  }
  const analyze=(views,i)=>{
    const orbit=views.filter(r=>r.yaw!=='directed').map(r=>r.views[i])
    const directed=views.find(r=>r.yaw==='directed').views[i]
    const peak=key=>Math.max(...orbit.map(r=>r[key]))
    return {
      directions:orbit.length,
      silhouetteViews:orbit.filter(r=>r.silhouetteMM2>0).length,
      silhouettePeakMM2:peak('silhouetteMM2'),
      medianExchangedMM2:median(orbit.map(r=>r.exchangedMM2)),
      peakFaceDegrees:peak('faceNormalPeak'),
      medianSameFaceP95:median(orbit.map(r=>r.stableP95)),
      directedSilhouetteMM2:directed.silhouetteMM2,
      directedSameFaceP95:directed.stableP95
    }
  }
  return {frame:t.frame,cropMM:t.cropMM,objects:t.objects,
    trials:[24,44].map((radius,i)=>({radius,standard:analyze(t.views,i),fine:analyze(t.fine,i)}))}
}

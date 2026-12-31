export async function run() {
  const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const hits=data.baseline.filter(row=>row.targetPairs>0)
  const metric=rows=>{
    const min=Math.min(...rows.map(row=>row.depthMM))
    return {minimumMM:min,frame:rows.find(row=>row.depthMM===min).frame,
      samples:rows.filter(row=>row.pairs>0).length}
  }
  return {
    samples:data.baseline.length,first: hits[0].frame,last:hits.at(-1).frame,
    source:metric(data.baseline),trial:metric(data.trial),
    wholeFrameHits:data.before.length,trialWholeFrameHits:data.after.length,
    maxShiftMM:Math.max(...data.shift.map(row=>row[1])),
    rays:data.rays.map(row=>({
      frame:row.frame,totalDirections:row.directions.length-1,
      visibleDirections:row.directions.filter(d=>d.yaw!=='directed'&&d.visible>0).length,
      directed:row.directions.find(d=>d.yaw==='directed').visible,
      points:row.points,segmentsMM:row.segmentsMM,
      peakVisible:Math.max(...row.directions.map(d=>d.visible))
    }))
  }
}

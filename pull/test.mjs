export async function run() {
  const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const rows=t.rows
  const first=rows[0]
  const metrics=key=>{
    const near=rows.filter(row=>row[key]<1)
    return {minimumMM:Math.min(...rows.map(row=>row[key])),lastBelow1:near.at(-1).frame,countBelow1:near.length}
  }
  return {
    samples:rows.length,faces:t.faces,expandedFaces:t.expandedFaces,
    marker:metrics('markerMM'),surface:metrics('nearestMM'),expanded:metrics('expandedMM'),
    crossed:rows.filter(r=>r.crossings>0).length,expandedCrossed:rows.filter(r=>r.expandedCrossings>0).length,
    initial:{finger:first.rightGroups,opposite:first.leftGroups,proxyOffsetMM:first.proxyOffsetMM,
      wristOffsetMM:first.wristOffsetMM,markerWristMM:first.markerWristMM,thumbMM:first.thumbMM},
    samplesAt:[0,1,2,3,4,5,6,7].map(f=>{
      const r=rows.find(row=>row.frame===f)
      return {frame:f,markerMM:r.markerMM,surfaceMM:r.nearestMM,expandedMM:r.expandedMM}
    }),
    namedTriggers:t.triggerNodes.length,effectSocket:t.effectSocket
  }
}

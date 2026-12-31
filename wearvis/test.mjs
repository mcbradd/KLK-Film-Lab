const pct=x=>Number((x*100).toFixed(2))
export async function run(){
  const data=await (await fetch(new URL('./metrics.json',import.meta.url))).json()
  const frames=data.rows.map(t=>{
    if(t.directions!==384||t.opposedCount!==t.opposedFaces.length)throw Error('Incomplete sample')
    const visible=t.highEdges.filter(e=>e.directed===1).map(e=>e.ids)
    const worst=t.highEdges.reduce((a,b)=>a.strain>b.strain?a:b)
    if(worst.strain!==t.peakStrain)throw Error('Peak mismatch')
    return {frame:t.frame,look:t.look,triangles:t.triangles,peakStrainPct:Number(t.peakStrain.toFixed(2)),
      severeEdges:t.highEdges.length,visibleEdges:visible,worstEdge:worst.ids,
      severeDirectedPct:pct(t.severeEdges.directed),severeAnyPct:pct(t.severeEdges.anyVisible),
      severeMeanPct:pct(t.severeEdges.meanVisible),worstDirectedPct:pct(worst.directed),
      worstMeanPct:pct(worst.meanVisible),opposedCount:t.opposedCount,
      opposedDirectedPct:t.opposed?pct(t.opposed.directed):null,
      opposedAnyPct:t.opposed?pct(t.opposed.anyVisible):null,
      opposedMeanPct:t.opposed?pct(t.opposed.meanVisible):null,
      opposedSelfOnlyAnyPct:t.opposed?pct(t.opposed.selfOnlyAny):null}
  })
  return {directions:384,frames,cone:data.cone}
}

const pct=x=>Number((x*100).toFixed(2))
export async function run(){
  const read=async n=>(await fetch(new URL('./visibility-'+n+'.json',import.meta.url))).json()
  const coarse=await read(64)
  const dense=await read(384)
  const frames=dense.map((r,i)=>{
    if(r.frame!==coarse[i].frame||r.uniqueEdges!==279||r.directions!==384)throw Error('Inconsistent sample')
    if(r.severe.weightedAny>r.severe.weightedLocalAny||r.worstEdge.peak!==1)throw Error('Invalid ray result')
    return {
      frame:r.frame, severeEdges:r.severeEdges, peakStrainPct:Number(r.worstStrain.toFixed(2)),
      worstEdgeMeanPct:pct(r.worstEdge.mean), worstEdgeAnyPct:pct(r.worstEdge.weightedAny),
      severeEdgeAnyPct:pct(r.edges.weightedAny), severeAreaPct:pct(r.severeAreaShare),
      severeVisibleAnyPct:pct(r.severe.weightedAny), severeVisibleMeanPct:pct(r.severe.mean),
      severeVisiblePeakPct:pct(r.severe.peak), severeLocalAnyPct:pct(r.severe.weightedLocalAny),
      allVisibleAnyPct:pct(r.all.weightedAny), allVisibleMeanPct:pct(r.all.mean),
      coarseSevereVisibleAnyPct:pct(coarse[i].severe.weightedAny),
      coarseSevereVisibleMeanPct:pct(coarse[i].severe.mean)
    }
  })
  return {directions:384,coarseDirections:64,frames}
}

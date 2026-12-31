export async function run() {
  const read = name => fetch(new URL(name + '.json', import.meta.url)).then(r => r.json())
  const models = await Promise.all(['armor', 'uniform'].map(read))
  const result = {}
  for (const model of models) {
    const {archive, triangles, matchedTriangles, quads, triFaces, maxForwardMM, maxReverseMM, correctedNeutral} = model
    if (triangles !== matchedTriangles || triangles !== 2 * quads + triFaces) throw new Error('Face count mismatch')
    const regions = {}
    for (const [name, region] of Object.entries(model.regions)) {
      const {samples, windingLoopPeakPct} = region.motion
      const peak = samples.reduce((a,b) => a.p95 >= b.p95 ? a : b)
      const windingLoops = region.loops.filter(x => x.winding === 1).map(x => x.edges)
      regions[name] = {windingLoops, rings:region.rings.map(x => x.edges), peakP95Pct:peak.p95,
        peakFrame:peak.frame, windingLoopPeakPct}
    }
    result[model.rig] = {archive, triangles, matchedTriangles, quads, triFaces, maxForwardMM,
      maxReverseMM, correctedNeutral, regions}
  }
  return result
}

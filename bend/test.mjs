export async function run() {
  const read = file => fetch(new URL(file, import.meta.url)).then(r => r.json())
  const [w,d] = await Promise.all([read('./weights.json'),read('./dq.json')])
  if (w.pose.length !== 361 || d.rows.length !== 361) throw new Error('Incomplete pose scan')
  const max = values => Math.max(...values)
  const sum = values => values.reduce((a,b) => a+b,0)
  const weight = {
    changedVertices:w.affected, maxWeightPoints:w.maxWeight*100,
    frame7Pct:w.pose[7].after.p95, peakP95Pct:max(w.pose.map(r=>r.after.p95)),
    handDriftMM:max(w.pose.map(r=>r.handDriftMM)), elbowDriftMM:max(w.pose.map(r=>r.driftMM)),
    worseFrames:w.pose.filter(r=>r.after.p95>r.before.p95).length,
    normalReversalFrames:w.pose.filter(r=>r.flipped>0).length
  }
  const summary = name => {
    const rows = d.rows.map(r=>r[name])
    return {
      frame7Pct:rows[7].p95, peakP95Pct:max(rows.map(r=>r.p95)),
      frame7AreaPct:rows[7].areaP95, frame7NegativeNormals:rows[7].negative,
      frame7Pairs:rows[7].pairs, frame7NewPairs:rows[7].new,
      pairSamples:sum(rows.map(r=>r.pairs)), newPairFrames:rows.filter(r=>r.new>0).length,
      handDriftMM:max(rows.map(r=>r.handMM)), elbowDriftMM:max(rows.map(r=>r.elbowMM)),
      globalDriftMM:max(rows.map(r=>r.driftMM))
    }
  }
  return {poses:d.rows.length, edges:w.baseline.all.count, elbowFaces:d.faces,
    bendDeg:w.baseline.angleDeg, uniqueP95Pct:w.baseline.unique.p95,
    constantWeightPct:w.baseline.constantWeight.p95, areaOver50Pct:w.baseline.areaOver50PctShare*100,
    linear:summary('linear'), weight, full:summary('full'), feather:summary('feather'), checks:d.checks}
}

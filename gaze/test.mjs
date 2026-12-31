import input from './input.mjs'
const round = n => Number(n.toFixed(6))

export function run() {
  const {sha256, pairs, upper, lower} = input
  const peak = Math.max(...lower.travel)
  const full = []
  const baseline = []
  const fitted = []
  let maxChangeBelowHalf = 0
  for (let f = 0; f < 361; f++) {
    const closure = lower.travel[f] > peak * 0.999 ? 1 : lower.travel[f] / peak
    if (closure > 0.99999) full.push(f)
    for (const p of pairs) {
      const gap = p.gap + p.u * upper.travel[f] - p.l * lower.travel[f]
      // Blend the weighted travel into a shared seam only near closure.
      const t = Math.min(1, Math.max(0, (closure - 0.5) / 0.25))
      const adjusted = p.gap <= 0 ? gap : gap + t * t * (3 - 2 * t) * (p.gap * (1 - closure) - gap)
      if (closure <= 0.5) maxChangeBelowHalf = Math.max(maxChangeBelowHalf, Math.abs(adjusted - gap))
      baseline.push(gap)
      fitted.push(adjusted)
    }
  }
  function stats(values) {
    const interior = values.filter((v, i) => pairs[i % pairs.length].gap > 0)
    const closed = full.flatMap(f => pairs.flatMap((p, i) => p.gap > 0 ? [values[f * pairs.length + i]] : []))
    return {
      interiorCrossings: interior.filter(v => v < -0.001).length,
      worstOverlapMm: round(Math.max(0, -Math.min(...values))),
      crossedSamples: values.filter(v => v < -0.001).length,
      fullBlinkMaxAbsGapMm: round(Math.max(...closed.map(Math.abs))),
      fullBlinkMeanAbsGapMm: round(closed.reduce((s, v) => s + Math.abs(v), 0) / closed.length)
    }
  }
  if (full.join() !== '63,102,302') throw new Error('Unexpected blink frames')
  if (maxChangeBelowHalf !== 0) throw new Error('Unexpected change below half closure')
  return {sha256, frames:361, pairsPerFrame:pairs.length, full, maxChangeBelowHalf,
    baseline:stats(baseline), fitted:stats(fitted)}
}

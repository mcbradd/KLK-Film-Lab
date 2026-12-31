import {pose, evaluate, solve, correct, duration, geometry} from './solver.mjs'

const steps = 16
const round = n => Number(n.toFixed(6))
const samples = Array.from({length: duration * steps + 1}, (_, i) => i / steps)
function check(ok, message) {
  if (!ok) throw new Error(message)
}

function baked(mode, rate, sharp = false) {
  const offsets = Array.from({length: duration * rate + 1}, (_, i) => solve(i / rate, mode, sharp).offset)
  return t => {
    const frame = t * rate
    const i = Math.floor(frame)
    const amount = frame - i
    const a = offsets[i], b = offsets[i + 1] ?? a
    return evaluate(pose(t, sharp), a + amount * (b - a))
  }
}

function audit(sample) {
  let peak = -Infinity, minGap = Infinity, minTip = Infinity, maxTurn = 0
  let crossings = 0, missedByTip = 0, keyCrossings = 0
  let maxSegmentError = 0, maxStep = 0, lastTip = null, lastOffset = null, offsetStep = 0
  let rootDrift = 0, maxTipDisplacement = 0, peakFrame = 0
  const trace = []
  for (const t of samples) {
    const {gap, tip, points, offset} = sample(t)
    const end = points[3]
    const travel = Math.hypot(end[0] - 100, end[1] - 256)
    if (travel > peak) {
      peak = travel
      peakFrame = t
    }
    const base = solve(t, 'raw').points[3]
    maxTipDisplacement = Math.max(maxTipDisplacement, Math.hypot(end[0] - base[0], end[1] - base[1]))
    rootDrift = Math.max(rootDrift, Math.hypot(points[0][0] - 100, points[0][1]))
    maxTurn = Math.max(maxTurn, offset * 180 / Math.PI)
    minGap = Math.min(minGap, gap)
    minTip = Math.min(minTip, tip)
    if (gap < 0) {
      crossings++
      if (tip >= 0) missedByTip++
      if (Number.isInteger(t)) keyCrossings++
    }
    for (let i = 0; i < 3; i++) {
      const a = points[i], b = points[i + 1]
      maxSegmentError = Math.max(maxSegmentError, Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - geometry.lengths[i]))
    }
    if (lastTip) {
      maxStep = Math.max(maxStep, Math.hypot(end[0] - lastTip[0], end[1] - lastTip[1]))
      offsetStep = Math.max(offsetStep, Math.abs(offset - lastOffset) * 180 / Math.PI)
    }
    lastTip = end
    lastOffset = offset
    trace.push(JSON.stringify(points))
  }
  for (const t of samples.slice().reverse()) {
    check(trace[t * steps] === JSON.stringify(sample(t).points), 'Reverse seek changed pose')
  }
  check(trace[0] === trace.at(-1), 'Rest mismatch')
  check(rootDrift === 0 && maxSegmentError < 1e-8, 'Bone lengths changed')
  return {
    crossings, missedByTip, keyCrossings, minGapMm: round(minGap), minTipMm: round(minTip),
    maxTurnDeg: round(maxTurn), peakFrame, peakTravelMm: round(peak),
    maxTipCorrectionMm: round(maxTipDisplacement), maxTipStepMm: round(maxStep),
    maxTurnStepDeg: round(offsetStep), rootDriftMm: round(rootDrift),
    maxLengthErrorMm: round(maxSegmentError), reverseMatches: trace.length
  }
}

export function run() {
  const trials = {
    raw: audit(t => solve(t, 'raw')),
    tip: audit(t => solve(t, 'tip')),
    chain: audit(t => solve(t, 'chain')),
    baked24: audit(baked('chain', 1)),
    baked96: audit(baked('chain', 4))
  }
  check(trials.raw.missedByTip > 0 && trials.tip.crossings > 0, 'Missing negative control')
  check(trials.chain.crossings === 0 && trials.chain.minGapMm >= geometry.margin, 'Failed chain solve')
  check(trials.raw.peakTravelMm === trials.chain.peakTravelMm, 'Lost peak travel')
  // Infeasible contact remains a visible failure. A root planted inside the sphere cannot move.
  const blocked = {shoulder: [100, 0], angles: [0, 0, 0]}
  check(evaluate(blocked, geometry.maxTurn).gap < 0, 'Invalid impossibility fixture')
  let rejected = false
  try {
    correct(blocked, 'chain')
  } catch (error) {
    rejected = error.message === 'No clear pose within the root limit'
  }
  check(rejected, 'Infeasible root silently accepted')
  const sharpLift = {
    live: audit(t => solve(t, 'chain', true)),
    baked24: audit(baked('chain', 1, true)),
    baked96: audit(baked('chain', 4, true))
  }
  check(sharpLift.live.crossings === 0 && sharpLift.baked24.keyCrossings === 0 && sharpLift.baked24.crossings > 0,
    'Failed the fast shoulder stress test')
  return {fps: 24, samples: samples.length, steps, geometry, trials, sharpLift, blockedRootRejected: rejected}
}

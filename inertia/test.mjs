import {solve, offset} from './solve.mjs'

const round = n => Math.round(n * 1000) / 1000 || 0
const distance = (p,i,j) => Math.hypot(p[i]-p[j], p[i+1]-p[j+1], p[i+2]-p[j+2])
function check(ok, label) {
  if (!ok) throw new Error(label)
}

function measure(kind, damping, {frames, cols, rows}) {
  const initial = frames[0], stride = 3*cols
  let maxStretch = 0, maxCompression = 0, maxPin = 0, lastMotion = 0
  let maxDiagonalStretch = 0, maxDiagonalCompression = 0
  const lag = []
  check(frames.length === 73, 'sample count')
  for (const [f,p] of frames.entries()) {
    check(p instanceof Float32Array && p.length === rows*stride && p.every(Number.isFinite), 'xyz samples')
    const move = offset(f)-offset(0)
    let mean = 0
    for (let i=0; i<p.length; i+=3) {
      if (i < stride) maxPin = Math.max(maxPin, Math.hypot(p[i]-initial[i]-move,p[i+1]-initial[i+1],p[i+2]-initial[i+2]))
      if (i >= p.length-stride) mean += (initial[i]+move-p[i])/cols
      if (f >= 67) lastMotion = Math.max(lastMotion, Math.hypot(p[i]-frames[f-1][i],p[i+1]-frames[f-1][i+1],p[i+2]-frames[f-1][i+2]))
      function edge(j) {
        const strain = distance(p,i,j)/distance(initial,i,j) - 1
        maxStretch = Math.max(maxStretch,strain)
        maxCompression = Math.max(maxCompression,-strain)
      }
      if (i >= stride) edge(i-stride)
      if (kind==='cloth' && i%stride) {
        edge(i-3)
        // Soft diagonals allow shear. Report these separately from warp and weft.
        if (i >= stride) {
          for (const [a,b] of [[i,i-stride-3],[i-3,i-stride]]) {
            const strain = distance(p,a,b)/distance(initial,a,b) - 1
            maxDiagonalStretch = Math.max(maxDiagonalStretch, strain)
            maxDiagonalCompression = Math.max(maxDiagonalCompression, -strain)
          }
        }
      }
    }
    lag.push(mean)
  }
  const peak = Math.max(...lag)
  check(maxPin < 1e-6, 'pin drift')
  check(maxStretch < 0.025 && maxCompression < 0.025, 'structural strain')
  check(peak > 0.2 && peak < 0.64 && lag[12] > 0.15, 'tip response')
  check(Math.abs(lag[72]) < 0.03 && lastMotion < 0.015, 'residual motion')
  check(damping===2 || lastMotion < 0.001, 'late frame motion')
  return {damping, peakLagMM:round(1000*peak), peakFrame:lag.indexOf(peak),
    stopLagMM:round(1000*lag[12]), overshootMM:round(-1000*Math.min(0,...lag.slice(12))),
    finalErrorMM:round(1000*Math.abs(lag[72])), lastSixMaxStepMM:round(1000*lastMotion),
    maxStretchPct:round(100*maxStretch), maxCompressionPct:round(100*maxCompression),
    maxPinErrorMM:round(1000*maxPin),
    ...(kind==='cloth' ? {maxDiagonalStretchPct:round(100*maxDiagonalStretch),
      maxDiagonalCompressionPct:round(100*maxDiagonalCompression)} : {})}
}

function evaluate(kind) {
  const base = solve(kind)
  const {cols,rows} = base
  check(kind==='cloth' ? cols===19 && rows===21 : cols===15 && rows===17, 'grid')
  const trials = [2,5,11].map(d => measure(kind,d,d===5 ? base : solve(kind,d)))
  const replay = solve(kind,5)
  const replayExact = base.frames.every((p,f) => p.every((x,i) => x === replay.frames[f][i]))
  check(replayExact, 'replay')
  const [light,medium,heavy] = trials
  check(light.overshootMM > medium.overshootMM && medium.overshootMM > heavy.overshootMM, 'overshoot order')
  check(light.stopLagMM < medium.stopLagMM && medium.stopLagMM < heavy.stopLagMM, 'drag response')
  return {cols,rows,replayExact,trials}
}

export function run() {
  check(offset(0)===-0.32 && offset(12)===0.32 && offset(72)===0.32,'support')
  return {fps:24,frames:73,stopFrame:12,cloth:evaluate('cloth'),hair:evaluate('hair')}
}

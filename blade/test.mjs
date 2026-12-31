import samples from './input.mjs'

const peak = rows => rows.reduce((a,b) => a[3] >= b[3] ? a : b)
const round = n => Number(n.toFixed(5))

function clearance(lift) {
  const rows = samples.filter(([f]) => f >= 5 && f <= 15)
  const heights = rows.map(([f,h]) => h + lift(f,h))
  const changes = heights.slice(1).map((h,i) => h - heights[i])
  return {
    minimumMm: round(Math.min(...heights)),
    belowPlane: heights.filter(h => h < 0).length,
    peakLiftMm: round(Math.max(...rows.map(([f,h]) => lift(f,h)))),
    peakVerticalStepChangeMm: round(Math.max(...changes.slice(1).map((v,i) => Math.abs(v - changes[i]))))
  }
}

export function run() {
  const planted = samples.filter(([f]) => f <= 5)
  const held = samples.filter(([f]) => f >= 15)
  const whole = held.filter(([f]) => Number.isInteger(f))
  const worst = peak(held)
  const original = clearance(() => 0)
  const clamp = clearance((f,h) => Math.max(0,-h))
  const lifted = clearance(f => 6 * Math.max(0,Math.min(1,f-12,15-f)))
  if (original.belowPlane !== 3 || lifted.belowPlane || lifted.peakVerticalStepChangeMm > original.peakVerticalStepChangeMm ||
      peak(whole)[3] > .001 || planted.some(row => row[2] !== 0)) throw Error('Blade check failed')
  return {
    samples: samples.length,
    plantedSamples: planted.length,
    plantedHeightMm: planted[0][1],
    minimumWholeReleaseMm: Math.min(...samples.filter(([f]) => f > 5 && f < 15 && Number.isInteger(f)).map(row => row[1])),
    lowestFrame: samples.find(row => row[1] === original.minimumMm)[0],
    original, clamp, lifted,
    heldWholePeakGripMm: peak(whole)[3],
    heldPeakGripMm: worst[3],
    heldPeakFrame: worst[0],
    peakTipStepMm: Math.max(...samples.map(row => row[2]))
  }
}

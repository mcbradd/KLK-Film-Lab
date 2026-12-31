import input from './samples.mjs'

const { rows, ...meta } = input
const steps = Array.from({length: 21}, (_, i) => i)
const peakDistance = Math.max(...rows.map(([distance]) => distance))

// Minimize contacts plus a penalty for new pairs and lost motion.
// Only permit a change of one 5% step between adjacent frames.
export function fit(avoidNewPairs) {
  let costs = steps.map(() => 0)
  const parents = rows.map(([distance, options]) => {
    const previous = costs
    const links = []
    costs = steps.map(step => {
      let best = step
      for (const candidate of [step - 1, step + 1]) {
        if (previous[candidate] < previous[best]) best = candidate
      }
      links[step] = best
      const [contacts, introduced] = options[step]
      if (step < 10 || (distance === peakDistance && step !== 20)) return Infinity
      if (avoidNewPairs && introduced) return Infinity
      return previous[best] + contacts + 3 * introduced + 4 * (20 - step) / 20
    })
    return links
  })
  let step = costs.lastIndexOf(Math.min(...costs))
  return parents.reverse().map(links => {
    const current = step
    step = links[step]
    return current
  }).reverse()
}

function summarize(path) {
  let pairFrames = 0, introduced = 0, peakTravelMM = 0, travel = 0, total = 0
  let peak = 0, maxGainChange = 0
  rows.forEach(([distance, options], frame) => {
    const step = path[frame]
    const [contacts, added] = options[step]
    pairFrames += contacts
    introduced += added
    peak = Math.max(peak, contacts)
    maxGainChange = Math.max(maxGainChange, Math.abs(step - (path[frame - 1] ?? step)))
    total += distance
    travel += distance * step / 20
    peakTravelMM = Math.max(peakTravelMM, distance * step / 20)
  })
  return {pairFrames, introduced, peak, peakTravelMM: +peakTravelMM.toFixed(4),
    retainedPercent: +(100 * travel / total).toFixed(2), maxGainChangePercent: maxGainChange * 5}
}

export function run() {
  return {...meta, frames: rows.length, original: summarize(rows.map(() => 20)),
    uniform75: summarize(rows.map(() => 15)), fitted: summarize(fit(false)),
    noNewPairs: summarize(fit(true))}
}

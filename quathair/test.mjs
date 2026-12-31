import input from './samples.mjs'

const {rows, curves, ...meta} = input
const steps = Array.from({length: 21}, (_, i) => i)
const peak = Math.max(...rows.map(row => row[20][2]))

function fit(strict) {
  let costs = steps.map(() => 0)
  const parents = rows.map(row => {
    const previous = costs
    const links = []
    costs = steps.map(step => {
      let best = step
      for (const candidate of [step-1, step+1]) {
        if (previous[candidate] < previous[best]) best = candidate
      }
      links[step] = best
      const [contacts, added] = row[step]
      if (step < 10 || (row[20][2] === peak && step !== 20) || (strict && added)) return Infinity
      return previous[best] + contacts + 3 * added + (20-step)/5
    })
    return links
  })
  let step = costs.lastIndexOf(Math.min(...costs))
  if (!Number.isFinite(costs[step])) throw Error('No feasible temporal fit')
  return parents.reverse().map(links => {
    const current = step
    step = links[step]
    return current/20
  }).reverse()
}

function summary(gains) {
  let pairFrames = 0, introduced = 0, peakTravelMM = 0, travel = 0, total = 0
  let peak = 0, change = 0
  rows.forEach((row, frame) => {
    const step = Math.round(gains[frame]*20)
    const [contacts, added, distance] = row[step]
    pairFrames += contacts
    introduced += added
    peak = Math.max(peak, contacts)
    change = Math.max(change, Math.abs(step - Math.round((gains[frame-1] ?? gains[frame])*20)))
    total += row[20][2]
    travel += distance
    peakTravelMM = Math.max(peakTravelMM, distance)
  })
  return {pairFrames, introduced, peak, peakTravelMM,
    retainedPercent: +(100*travel/total).toFixed(2), maxGainChangePercent: change*5}
}

export function run() {
  const fitted = fit(false), strict = fit(true)
  return {...meta, frames: rows.length, original: summary(rows.map(() => 1)),
    uniform75: summary(rows.map(() => .75)), oldFitted: summary(curves.fitted),
    oldStrict: summary(curves.strict), fitted: summary(fitted), strict: summary(strict),
    gains: {fitted, strict}}
}

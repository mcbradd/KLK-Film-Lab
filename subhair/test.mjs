import input from './samples.mjs'

const {rows, strict, corrected, ...meta} = input

function summary(index) {
  let pairs = 0, added = 0, intraFramePairs = 0, peak = 0
  let totalTravel = 0, travel = 0, peakTravelMM = 0
  const failures = []
  rows.forEach((row, i) => {
    const [contacts, introduced, distance] = row[index]
    pairs += contacts
    added += introduced
    if (i % 4) intraFramePairs += contacts
    if (introduced) failures.push([i / 4, introduced])
    peak = Math.max(peak, contacts)
    travel += distance
    totalTravel += row[1][2]
    peakTravelMM = Math.max(peakTravelMM, distance)
  })
  return {pairs, intraFramePairs, integerPairs: pairs - intraFramePairs, added, failures, peak,
    peakTravelMM, retainedPercent: +(100 * travel / totalTravel).toFixed(2)}
}

export function run() {
  const maxGainChangePercent = Math.max(...corrected.slice(1).map((x,i) => Math.abs(x - corrected[i]))) * 100
  return {...meta, samples: rows.length, fractionalSamples: rows.length - strict.length,
    full: summary(1), strict: summary(2), corrected: summary(3),
    changedKeys: corrected.filter((x,i) => x !== strict[i]).length,
    maxGainChangePercent: +maxGainChangePercent.toFixed(3)}
}

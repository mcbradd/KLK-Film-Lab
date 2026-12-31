import input from './samples.mjs'

export function run() {
  const {rows, ...meta} = input
  function summarize(col) {
    const counts = rows.map(row => row[col])
    return {
      frames: counts.filter(n => n > 0).length,
      pairFrames: counts.reduce((a,b) => a+b,0),
      peak: Math.max(...counts),
      peakFrame: counts.indexOf(Math.max(...counts))+1
    }
  }
  const peak = Math.max(...rows.map(row => row[4]))
  return {...meta, frames: rows.length, fps:24, movingVertices:5039,
    neutral: summarize(0), original: summarize(1), reduced75Percent: summarize(2),
    introducedByReduction: summarize(3),
    local15mm:summarize(5), introducedByLocal:summarize(6),
    peakTravelMM: {local:Math.max(...rows.map(row => row[7])), original:peak, reduced: Number((peak*.75).toFixed(4))}
  }
}

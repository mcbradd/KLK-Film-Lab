export async function run() {
  const response = await fetch(new URL('./result.json', import.meta.url))
  if (!response.ok) throw Error('Missing turn data')
  const {build, chrome, gpu, rows, turns, controlDifference, errors} = await response.json()
  if (errors.length || rows.length !== 12 || turns.length !== 4 || controlDifference)
    throw Error('Incomplete comparison')
  const views = rows.map(({yaw, samples, weak, tint}) => {
    if (!samples || weak.length !== 3 || weak.some(n => n < 0 || n > samples))
      throw Error('Invalid contour counts')
    return {yaw, samples, weakPercent: weak.map(n => +(100*n/samples).toFixed(1)), tint}
  })
  const timing = turns.map(({mode,trace}) => {
    const times = [], steps = []
    for (let i=1; i<trace.length; i++) {
      const [t,yaw] = trace[i], [previous,angle] = trace[i-1]
      const step = (yaw-angle+360)%360
      if (t <= previous || step <= 0 || (yaw < angle) !== (i === trace.length-1))
        throw Error('Broken rotation')
      times.push(t-previous)
      steps.push(step)
    }
    const degrees = steps.reduce((a,b) => a+b,0)
    if (degrees < 358 || degrees > 362) throw Error('Partial turn')
    times.sort((a,b) => a-b)
    const percentile = q => +times[Math.ceil(times.length*q)-1].toFixed(2)
    return {mode: mode === 2 ? 'Revised' : 'Original', intervals: times.length,
      degrees: +degrees.toFixed(2), medianMs: percentile(.5), p95Ms: percentile(.95),
      maxMs: times.at(-1), maxStepDegrees: +Math.max(...steps).toFixed(3)}
  })
  return {build,chrome,gpu,controlDifference,views,timing,
    improved: rows.filter(r=>r.weak[2]<r.weak[0]).length,
    worse: rows.filter(r=>r.weak[2]>r.weak[0]).length,
    maxOutside: Math.max(...rows.map(r=>r.outside)),
    maxRepeat: Math.max(...rows.map(r=>r.restored))}
}

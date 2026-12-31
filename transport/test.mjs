const round = value => Number(value.toFixed(3))
const peak = samples => round(Math.max(...samples.map(Math.abs)))
const percentile = (samples, p) => round(samples.sort((a,b) => a-b)[Math.ceil(samples.length*p)-1])

function analyze({speed, stalled, events}, simulation) {
  const release = events.findIndex(event => event.type === 'release')
  const after = events.slice(release + 1)
  const seeks = after.filter(event => event.type === 'assign')
  const completed = after.filter(event => event.type === 'seeked')
  const renders = after.filter(event => event.type === 'render')
  const active = renders.filter(event => !event.paused && !event.seeking && event.ready >= 3)
  const errors = active.map(event => (event.frame / 24 - event.media) * 1000)
  const allRenders = events.filter(event => event.type === 'render')
  const intervals = allRenders.slice(1).map((event, i) => event.value - allRenders[i].value)
  const latency = completed.map((event, i) => event.ms - seeks[i].ms)
  const modeled = simulation.cases.filter(row => row.policy === 'r06' && row.speed === speed &&
    row.scrub && !row.audioStall && row.stalled === stalled)
  return {
    speed, stalled, assignments: seeks.length, seeked: completed.length,
    playing: after.filter(event => event.type === 'playing').length,
    waiting: after.filter(event => event.type === 'waiting').length,
    firstSeekedMs: round(completed[0].ms - seeks[0].ms),
    maxSeekedMs: peak(latency),
    firstActiveMs: round(active[0].ms - events[release].ms),
    samples: active.length, held: renders.length - active.length,
    finalFrame: round(renders.at(-1).frame),
    peakDriftMs: peak(errors), p95DriftMs: percentile(errors.map(Math.abs), .95),
    overOneFrame: errors.filter(error => Math.abs(error) > 1000/24).length,
    maxFrameDifference: peak(active.map(event => event.displayed - Math.floor(event.media * 24))),
    maxGapMs: peak(intervals), medianGapMs: percentile(intervals, .5),
    p95GapMs: percentile(intervals, .95),
    maxSkipped: Math.max(0, ...renders.slice(1).map((event, i) => event.displayed - renders[i].displayed - 1)),
    model: modeled.map(row => ({delayMs: row.seekDelayMs, seeks: row.seeks,
      peakDriftMs: row.peakDriftMs, active: row.audibleCallbacks}))
  }
}

export async function run() {
  const load = async path => (await fetch(new URL(path, import.meta.url))).json()
  const [trace, simulation] = await Promise.all([load('./trace.json'), load('../sync/result.json')])
  const {build, browser, gpu, runs} = trace
  return {build, browser, gpu, runs: runs.map(row => analyze(row, simulation))}
}

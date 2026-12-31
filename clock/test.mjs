const round = value => Number(value.toFixed(3))
const peak = values => round(Math.max(...values.map(Math.abs)))
const percentile = (values, p) => round([...values].sort((a,b) => a-b)[Math.ceil(values.length*p)-1])

function analyze({variant, repeat, speed, stalled, events}) {
  const release = events.findIndex(event => event.type === 'release')
  const after = events.slice(release + 1)
  const seeks = after.filter(event => event.type === 'assign')
  const renders = after.filter(event => event.type === 'render')
  const active = renders.filter(event => !event.paused && !event.seeking && event.ready >= 3)
  const errors = active.map(event => Math.abs(event.frame / 24 - event.media) * 1000)
  const intervals = renders.slice(1).map((event, i) => event.value - renders[i].value)
  const firstAdvance = active.find(event => event.media > seeks[0].value)
  const steps = renders.slice(1).map((event, i) => event.displayed - renders[i].displayed)
  const last = renders.at(-1)
  const elapsed = last.ms - events[release].ms
  return {
    variant, repeat, speed, stalled,
    assignments: seeks.length, seeked: after.filter(event => event.type === 'seeked').length,
    firstAdvanceMs: firstAdvance ? round(firstAdvance.ms - events[release].ms) : null,
    samples: active.length, held: renders.length - active.length,
    peakDriftMs: peak(errors), p95DriftMs: percentile(errors, .95),
    overOneFrame: errors.filter(error => error > 1000/24).length,
    maxFrameDifference: peak(active.map(event => event.displayed - Math.floor(event.media * 24))),
    medianGapMs: percentile(intervals, .5), p95GapMs: percentile(intervals, .95),
    maxGapMs: peak(intervals), maxSkipped: Math.max(0, ...steps) - 1,
    repeated: steps.filter(step => step === 0).length,
    reversed: steps.filter(step => step < 0).length,
    finalFrame: round(last.frame), wallLagMs: round(elapsed - (last.frame - 180) * 1000 / (speed * 24))
  }
}

export function analyzeTrace({build, candidate, browser, gpu, duration, checks, runs}) {
  const rows = runs.map(analyze)
  const summary = ['original','media'].map(variant => {
    const group = rows.filter(row => row.variant === variant)
    const values = key => group.map(row => row[key])
    const total = key => values(key).reduce((a,b) => a+b, 0)
    return {variant, runs: group.length, assignments: total('assignments'),
      peakDriftMs: peak(values('peakDriftMs')), samples: total('samples'),
      overOneFrame: total('overOneFrame'), maxFrameDifference: peak(values('maxFrameDifference')),
      maxSkipped: peak(values('maxSkipped')), reversed: total('reversed'),
      medianWallLagMs: percentile(values('wallLagMs'), .5),
      medianFirstAdvanceMs: percentile(values('firstAdvanceMs'), .5)}
  })
  return {build, candidate, browser, gpu, duration, checks, summary, runs: rows}
}

export async function run() {
  const response = await fetch(new URL('./trace.json', import.meta.url))
  return analyzeTrace(await response.json())
}

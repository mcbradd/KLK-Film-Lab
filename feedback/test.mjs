const ms = n => Number(n.toFixed(3))

export async function run() {
  const data = await (await fetch(new URL('./metrics.json', import.meta.url))).json()
  const trials = data.trials.map(t => {
    const first = new Map()
    const captures = new Map()
    const timeline = new Map()
    for (const [pose, time, count] of t.presentations) {
      if (!first.has(pose)) first.set(pose, time)
      if (!timeline.has(time)) timeline.set(time, new Set())
      timeline.get(time).add(pose)
      if (count < 1) throw Error('Missing display event')
    }
    for (const [pose, time, error] of t.captures) {
      if (error >= 0.01) throw Error('Bad calibration match')
      if (!captures.has(pose)) captures.set(pose, time)
    }
    const poses = [...first.keys()]
    const sharedTimes = [...timeline].filter(([, tags]) => tags.size > 1).map(([time, tags]) => [time, ...tags])
    if (!t.confirmed || poses.some((n, i) => i !== n) || poses.length !== data.calibrationCount) {
      throw Error('Incomplete presentation evidence')
    }
    const gaps = poses.slice(1).map(i => ms(first.get(i) - first.get(i - 1)))
    return {
      confirmed:t.confirmed, readyMS:t.readyMS, queueMS:t.queueMS,
      presented:poses.length, captured:captures.size, missingCaptures:poses.filter(p=>!captures.has(p)),
      uniqueFirstTimes:new Set(first.values()).size, sharedTimes,
      firstFeedbackMS:first.get(0), lastFeedbackMS:first.get(12),
      firstCaptureMS:captures.get(0), lastCaptureMS:captures.get(12),
      minGapMS:Math.min(...gaps), maxGapMS:Math.max(...gaps), gaps
    }
  })
  return {build:data.build, chrome:data.chrome, resolution:data.resolution, trials}
}

function summarize({moving, rows}) {
  const intervals = []
  let degrees = 0
  let maxStep = 0
  let cameraDistance = 0
  for (let i = 1; i < rows.length; i++) {
    const [time, , yaw, x, y, z] = rows[i]
    const [previous, , angle, a, b, c] = rows[i-1]
    intervals.push(time - previous)
    const step = (yaw - angle + 540) % 360 - 180
    degrees += step
    maxStep = Math.max(maxStep, Math.abs(step))
    cameraDistance += Math.hypot(x-a, y-b, z-c)
  }
  intervals.sort((a,b) => a-b)
  const percentile = p => +intervals[Math.ceil(p * intervals.length)-1].toFixed(2)
  const last = rows.at(-1)
  return {
    mode: moving ? 'turntable' : 'fixed yaw',
    intervals: intervals.length,
    durationMs: +(last[0]-rows[0][0]).toFixed(1),
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
    peakMs: percentile(1),
    stallsOverFrame: intervals.filter(ms => ms > 1000/24).length,
    stallsOver100ms: intervals.filter(ms => ms > 100).length,
    startYaw: +rows[0][2].toFixed(2),
    endYaw: +last[2].toFixed(2),
    sweptDegrees: +degrees.toFixed(2),
    largestStepDegrees: +maxStep.toFixed(2),
    cameraDistance: +cameraDistance.toFixed(2),
    finalFrame: last[1]
  }
}

export async function run() {
  const {runs, controls} = await (await fetch(new URL('./result.json', import.meta.url))).json()
  const {playing, held, sought, resumed} = controls
  const last = resumed.at(-1)
  return {
    passes: runs.map(summarize),
    transport: {
      pausedFrame: held[0][1],
      heldMs: +(held.at(-1)[0]-held[0][0]).toFixed(1),
      stable: playing[3] === 1 && held.every(row => row[3] === 0 && row[1] === held[0][1]),
      seekFrame: sought[1],
      resumedFrame: last[1],
      resumed: sought[1] === 180 && !sought[3] && last[1] > 180 && resumed.every(row => row[3]),
      retainedYaw: [...held, sought, ...resumed].every(row => row[2] === 90)
    }
  }
}

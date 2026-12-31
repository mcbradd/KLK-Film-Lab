
const fps = 24
const round = value => Number(value.toFixed(3)) + 0

// Times are milliseconds. A seek reports its target immediately and holds
// the media clock until completion. A replacement seek resets that deadline.
function simulate(policy, speed, seekDelay, stalled, scrub, audioStall) {
  let scene = 1000
  let media = scene
  let ready = 0
  let last = 0
  let seeks = 0
  let peak = 0
  let missed = 0
  let held = 0
  let firstAudible = null
  let maxSkip = 0
  let previous = fps
  const errors = []
  const duration = 3000
  for (let tick = 1; tick <= 180; tick++) {
    const now = tick * 1000 / 60
    if (stalled && ((tick > 24 && tick < 39) || (tick > 90 && tick < 111))) continue
    const elapsed = now - last
    const start = Math.max(ready, last)
    const blocked = audioStall ? Math.max(0, Math.min(now, 2200) - Math.max(start, 2000)) : 0
    const active = Math.max(0, now - start) - blocked
    media += active * speed
    scene += elapsed * speed
    if (scrub && tick === 60) {
      // A drag holds playback until release. Release resumes on frame 180.
      scene = 180 * 1000 / fps
      previous = 180
      firstAudible = null
      media = scene
      ready = now + seekDelay
      seeks++
    }
    if (policy === 'r06') {
      if (Math.abs(scene - media) > 125) {
        media = scene
        ready = now + seekDelay
        seeks++
      }
    } else {
      scene = media
    }
    const frame = Math.floor(scene * fps / 1000 + 1e-8)
    maxSkip = Math.max(maxSkip, frame - previous - 1)
    previous = frame
    if (now < ready || (audioStall && now >= 2000 && now < 2200)) {
      held++
    } else {
      const error = Math.abs(scene - media)
      errors.push(error)
      peak = Math.max(peak, error)
      if (error > 1000 / fps) missed++
      if (scrub && tick > 60 && firstAudible === null) firstAudible = now - 1000
    }
    last = now
  }
  const target = (scrub ? 7500 : 1000) + (duration - (scrub ? 1000 : 0)) * speed
  return {
    policy, speed, seekDelayMs: seekDelay, stalled, scrub, audioStall, seeks,
    heldCallbacks: held, audibleCallbacks: errors.length,
    peakDriftMs: round(peak), audibleCallbacksOverOneFrame: missed,
    firstAudibleCallbackMs: firstAudible === null ? null : round(firstAudible),
    skippedFramesMax: maxSkip, sceneBehindWallMs: round(target - scene)
  }
}

export function run() {
  const cases = []
  for (const policy of ['r06', 'mediaClock']) {
    for (const speed of [0.25, 0.5, 1, 1.5, 2]) {
      for (const delay of [0, 60, 180]) {
        for (const stalled of [false, true]) {
          for (const scrub of [false, true]) {
            for (const audioStall of [false, true]) {
              cases.push(simulate(policy, speed, delay, stalled, scrub, audioStall))
            }
          }
        }
      }
    }
  }
  return { fps, callbacksPerSecond: 60, cases }
}


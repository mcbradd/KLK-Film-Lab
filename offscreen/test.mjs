function gaps(rows, column) {
  return rows.slice(1).map((row, i) => row[column] - rows[i][column])
}

const ms = value => Number(value.toFixed(1))

export async function run() {
  const trace = await (await fetch(new URL('./trace.json', import.meta.url))).json()
  const trials = trace.runs.map(trial => {
    const prime = trial.submissions.find(row => row[1] === 'prime')
    const frames = trial.submissions.filter(row => ['play', 'playback'].includes(row[1]))
    const last = frames.at(-1)
    const timing = gaps(frames, 4)
    const confirmed = trial.trusted && prime[2] === 2 && prime[3] < 0 && prime[4] > 0
    if (!confirmed || frames[0][2] !== 0 || last[2] !== 360 || trial.endFrame !== 360 ||
        trial.playing || trial.overlay || trial.playLabel !== 'Pause' ||
        gaps(frames, 2).some(n => n < 0) || gaps(trial.callbacks, 1).some(n => n < 0)) {
      throw new Error('Play interruption check failed')
    }
    return {
      confirmed, queueMS: trial.handledMS, firstRAFms: trial.firstRAFms, hudMS: trial.hudMS,
      drawMS: ms(prime[4] - prime[3]), remainingMS: prime[4],
      firstSubmitMS: frames[0][4], ackMS: trial.ackMS, firstFrame: frames[0][2], endFrame: last[2],
      peakGapMS: ms(Math.max(...gaps(trial.callbacks, 0))),
      peakSubmitGapMS: ms(Math.max(...timing)), submittedOverBudget: timing.filter(n => n > 1000 / 24).length,
      callbacks: trial.callbacks.length, submissions: frames.length, coalesced: last[0] - frames.length
    }
  })
  return {build: trace.build, chrome: trace.chrome, resolution: trace.resolution, trials}
}

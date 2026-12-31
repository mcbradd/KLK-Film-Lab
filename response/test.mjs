const ms = n => Number(n.toFixed(2))

export async function run() {
  const data = await (await fetch(new URL('./trace.json', import.meta.url))).json()
  const trials = data.runs.map(t => {
    const prime = t.submissions.find(row => row[0] === 'prime')
    const play = t.submissions.find(row => row[0] === 'play')
    const catchup = t.submissions.find(row => row[0] === 'playback')
    const zero = t.images.find(row => row[0] >= 0 && row[1] === 0)
    const moved = t.images.find(row => row[0] > zero[0] && row[1] > 0)
    const previewFrames = t.preview.map(row => row[1])
    const skipped = Array.from({length: previewFrames.at(-1)}, (_, i) => i).filter(f => !previewFrames.includes(f))
    const confirmed = t.trusted && prime[2] < 0 && prime[3] > 0 && prime[1] === 66
    if (!confirmed || t.label !== 'Pause' || play[1] !== 0 || catchup[1] < previewFrames.at(-1) ||
        t.submissions.at(-1)[1] !== 360 || t.images.some(row => row[0] > moved[0] && row[1] === 0)) {
      throw new Error('Unexpected playback trace')
    }
    const gaps = t.callbacks.slice(1).map((row, i) => row[0] - t.callbacks[i][0])
    return {
      confirmed, queueMS: t.handledMS, firstRAFms: t.firstRAFms, hudMS: t.hudMS,
      zeroMS: zero[0], firstMotionMS: moved[0], holdMS: ms(moved[0] - zero[0]),
      previewFrames, skipped, firstSubmitMS: play[3], catchupFrame: ms(catchup[1]),
      peakGapMS: ms(Math.max(...gaps)), readyMS: t.readyMS, endFrame: t.submissions.at(-1)[1]
    }
  })
  return {build: data.build, chrome: data.chrome, resolution: data.resolution, trials}
}

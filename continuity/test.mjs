const ms = n => Number(n.toFixed(2))
export async function run() {
  const data = await (await fetch(new URL('./trace.json', import.meta.url))).json()
  const trials = data.runs.map(t => {
    const prime = t.submissions.find(row => row[0] === 'prime' && row[1] === 66)
    const confirmed = t.trusted && prime[2] < 0 && prime[3] > 0
    const first = t.images.find(row => row[1][0] < 0.01)
    const move = t.images.find(row => row[0] > first[0] && row[2] > 1)
    const seen = new Map()
    for (const [time, distances] of t.images) {
      const frame = distances.indexOf(Math.min(...distances))
      if (distances[frame] < 0.01 && !seen.has(frame)) seen.set(frame, time)
    }
    const captured = [...seen.keys()]
    const missing = Array.from({length:13},(_,i)=>i).filter(i=>!seen.has(i))
    const times = [...seen.values()]
    const gaps = times.slice(1).map((time,i)=>ms(time-times[i]))
    if (!confirmed || captured.some((frame,i)=>i>0&&frame<captured[i-1])) throw Error('Invalid capture')
    const frames = t.submissions.filter(row=>row[0]==='play'||row[0]==='playback').map(row=>Math.floor(row[1]))
    const skipped = t.variant==='delay' ? [1,2,3].filter(i=>!frames.includes(i)) : missing
    const firstMotionPose = move[1].indexOf(Math.min(...move[1]))
    return {variant:t.variant, confirmed, readyMS:t.readyMS, queueMS:t.queueMS, playMS:t.playMS,
      zeroMS:first[0], firstMotionMS:move[0], holdMS:ms(move[0]-first[0]),
      firstMotionPose, firstMotionError:move[1][firstMotionPose],
      captured, missing, skipped, gaps, hudMS:t.hudMS,
      peakGapMS:ms(Math.max(...t.callbacks.slice(1).map((row,i)=>row[0]-t.callbacks[i][0])))}
  })
  return {build:data.build, chrome:data.chrome, resolution:data.resolution, trials}
}

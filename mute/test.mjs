function analyze({variant,rows,events,mutedAfterReload}) {
  const step = name => rows.find(row => row.step === name)
  const calls = events.filter(event => event.type === 'play')
  const blocked = step('blocked')
  const resumed = step('mutedResume')
  const advancing = name => {
    const row = step(name)
    return row.playing && !row.muted && !row.paused && row.media > 0
  }
  return {
    variant,
    denied: calls.filter(event => event.failure === 'NotAllowedError').length,
    blockedSeeks: events.filter(event => event.type === 'seeking' && event.ms < blocked.ms).length,
    framesDuringDenial: Math.round(blocked.frame - step('initial').frame),
    blockedLabel: blocked.title,
    blockedPressed: blocked.pressed,
    autoRecovered: advancing('policyCleared'),
    playingAfterClick: advancing('click'),
    mutedResume: resumed.muted && resumed.paused && resumed.pressed === 'false' &&
      resumed.frame > step('mute').frame &&
      !calls.some(event => event.ms > step('mute').ms && event.ms < resumed.ms),
    unmuted: advancing('unmute'),
    abortRecovered: calls.some(event => event.failure === 'AbortError') &&
      advancing('afterAbort') && step('afterAbort').media > step('beforeAbort').media,
    pausedAtEnd: step('end').paused,
    mutedAfterReload
  }
}

export async function run() {
  const {runs} = await (await fetch(new URL('./trace.json',import.meta.url))).json()
  return {runs:runs.map(analyze)}
}

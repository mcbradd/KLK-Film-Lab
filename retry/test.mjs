export async function run() {
  const {runs} = await (await fetch(new URL('./trace.json', import.meta.url))).json()
  const active = state => state.gesture && !state.muted && !state.paused && state.media > 0
  const muted = state => state.muted && state.paused && state.pressed === 'false'
  const normal = runs.filter(row => row.reload)
  const pause = runs.find(row => row.variant === 'latePause')
  const mute = runs.find(row => row.variant === 'lateMute')
  return {
    runs: normal.map(({variant,initial,before,calls,first,second,mute,reload,reloadCalls,unmute,storageErrors}) => ({
      variant,
      deniedInWindow: calls.filter(call => call.status === 'NotAllowedError' && !call.gesture && call.ms <= before.ms).length,
      frames: Math.round(before.frame-initial.frame),
      beforeGesture: before.gesture,
      label: before.title,
      firstClick: active(first),
      recovered: active(second || first),
      muted: muted(mute),
      mutedAfterReload: muted(reload),
      reloadCalls,
      afterReloadClick: active(unmute),
      storageErrors
    })),
    latePause: active(pause.resumed) && active(pause.settled) &&
      pause.settled.media > pause.resumed.media && pause.settled.title === 'Mute effects (M)',
    lateMute: muted(mute.settled) && mute.settled.title === 'Unmute effects (M)' && active(mute.restored)
  }
}

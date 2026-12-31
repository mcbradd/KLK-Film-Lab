export async function run() {
  const {runs} = await (await fetch(new URL('./trace.json', import.meta.url))).json()
  return {runs:runs.map(({variant,initial,before,calls,first,second,mute,reload,reloadCalls,unmute,storageErrors})=>{
    const active = state => state.gesture && !state.muted && !state.paused && state.media > 0
    const denied = calls.filter(call => call.status === 'NotAllowedError' && !call.gesture)
    return {
      variant,
      denied: denied.length,
      deniedInWindow: denied.filter(call => call.ms <= before.ms).length,
      frames: Math.round(before.frame-initial.frame),
      beforeGesture: before.gesture,
      label: before.title,
      pressed: before.pressed,
      firstClick: active(first),
      recovered: active(second || first),
      muted: mute.muted && mute.paused && mute.pressed === 'false',
      mutedAfterReload: reload.muted && reload.paused && reload.pressed === 'false',
      reloadCalls: reloadCalls.length,
      unmuted: active(unmute),
      storageErrors
    }
  })}
}

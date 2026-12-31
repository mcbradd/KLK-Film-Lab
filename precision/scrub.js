(function(global){
  const clamp = v => Math.max(0, Math.min(360, v))
  const gains = {
    direct: () => 1,
    stepped: offset => offset < 24 ? 1 : offset < 48 ? 0.5 : offset < 96 ? 0.25 : 0.125,
    smooth: offset => 1 / (1 + (offset / 30) ** 2)
  }
  function begin(mode, x, y, width = 300) {
    return {mode, x, y, anchorY:y, width, position:clamp(x / width * 360), moved:false}
  }
  function move(state, x, y) {
    const gain = gains[state.mode](Math.abs(y-state.anchorY))
    const position = state.mode === 'direct' ? clamp(x / state.width * 360) :
      clamp(state.position + (x-state.x)*360/state.width*gain)
    return {...state, x, y, position, moved:state.moved||x!==state.x||y!==state.y}
  }
  function release(state) {
    return Math.round(state.position)
  }
  global.Precision = {gains, begin, move, release}
})(globalThis)

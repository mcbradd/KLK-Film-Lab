/* Animation callbacks use milliseconds. The held position is always fractional. */
export const lastFrame = 360
export const fps = 24

export function begin(held, origin, rate = 1) {
  if (![held, origin, rate].every(Number.isFinite) || held < 0 || held > lastFrame || rate <= 0) {
    throw new RangeError('Invalid playback origin')
  }
  return {held, origin, rate}
}

export function position(segment, stamp, guarded) {
  if (!Number.isFinite(stamp)) throw new RangeError('Invalid callback timestamp')
  const elapsed = stamp - segment.origin
  const delta = (guarded ? Math.max(0, elapsed) : elapsed) * fps * segment.rate / 1000
  return Math.max(0, Math.min(lastFrame, segment.held + delta))
}

// Segment identity is a separate guard against callbacks from replaced seeks.
export function player(guarded) {
  let frame = 0
  let current = null
  let ends = 0
  return {
    seek(next) {
      frame = begin(next, 0).held
      current = null
    },
    pause() {
      current = null
    },
    resume(origin, rate = 1) {
      current = frame === lastFrame ? null : begin(frame, origin, rate)
      return current
    },
    tick(segment, stamp) {
      if (!current || segment !== current) return false
      frame = position(current, stamp, guarded)
      if (frame === lastFrame) {
        current = null
        ends++
      }
      return true
    },
    get frame() { return frame },
    get running() { return current !== null },
    get ends() { return ends }
  }
}

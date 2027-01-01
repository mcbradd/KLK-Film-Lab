const turns = [8, 8, 8, 8, 8, 240, 360, 8, 8, 8, 8, 8]
const radians = Math.PI / 180
export const duration = turns.length

function angle(time) {
  const frame = Math.floor(time)
  return turns.slice(0, frame).reduce((a, b) => a + b, 0) + (turns[frame] || 0) * (time - frame)
}

export function cache(mode) {
  const keys = []
  function add(time) {
    const half = angle(time) * radians / 2
    const sign = keys.length % 2 ? -1 : 1
    keys.push({time, z: sign * Math.sin(half), w: sign * Math.cos(half)})
  }
  add(0)
  turns.forEach((turn, frame) => {
    const steps = mode === 'Dense' ? 12 : mode === 'Adaptive' ? Math.ceil(turn / 30) : 1
    for (let i = 1; i <= steps; i++) add(frame + i / steps)
  })
  return keys
}

export function sample(keys, time) {
  const index = keys.findIndex(key => key.time >= time)
  if (index === 0) return keys[0]
  const a = keys[index - 1], b = keys[index]
  const t = (time - a.time) / (b.time - a.time)
  const dot = a.z * b.z + a.w * b.w
  const arc = Math.acos(Math.min(1, Math.abs(dot)))
  const weight = u => arc < 1e-7 ? u : Math.sin(u * arc) / Math.sin(arc)
  const left = weight(1 - t), right = weight(t) * (dot < 0 ? -1 : 1)
  return {z: left * a.z + right * b.z, w: left * a.w + right * b.w}
}

export function heading(keys, time) {
  const {z, w} = sample(keys, time)
  return 2 * Math.atan2(z, w) / radians
}

export function run() {
  return ['Sparse', 'Adaptive', 'Dense'].map(mode => {
    const keys = cache(mode)
    let peak = 0, travel = 0, previous = 0
    for (let i = 0; i <= duration * 120; i++) {
      const time = i / 120
      const current = heading(keys, time)
      const wrap = degrees => ((degrees % 360 + 540) % 360) - 180
      peak = Math.max(peak, Math.abs(wrap(current - angle(time))))
      travel += wrap(current - previous)
      previous = current
    }
    return {mode, keys: keys.length, peakDegrees: Math.round(peak * 1e6) / 1e6, travelDegrees: Math.round(travel)}
  })
}

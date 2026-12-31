/* Planar FK in millimetres. +x points back, +y down. Angles are in radians. */
const lengths = [94, 86, 76]
const radii = [17, 13, 8]
const shoulderRadius = 55
const margin = 1
const maxTurn = 0.85
export const duration = 48

function pulse(t, start, end) {
  if (t <= start || t >= end) return 0
  return Math.sin(Math.PI * (t - start) / (end - start)) ** 2
}

export function pose(t, sharp = false) {
  if (!Number.isFinite(t) || t < 0 || t > duration) throw new RangeError('Sample outside shot')
  const lift = pulse(t, 4, 24)
  const turn = pulse(t, 14, 36)
  return {
    shoulder: [18 + 74 * lift + 41 * turn + (sharp ? 14 * pulse(t, 9, 10) : 0), 257 - 28 * lift - 34 * turn],
    angles: [
      0.08 + 0.23 * pulse(t, 10, 30),
      -0.06 + 0.37 * pulse(t, 13, 34),
      0.15 + 0.34 * pulse(t, 16, 37)
    ]
  }
}

function clearance(a, b, center, radius) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const x = center[0] - a[0], y = center[1] - a[1]
  const u = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - dx * u, y - dy * u) - shoulderRadius - radius
}

export function evaluate(input, offset = 0) {
  const {shoulder, angles} = input
  const points = [[100, 0]]
  let angle = offset
  const gaps = []
  for (let i = 0; i < 3; i++) {
    angle += angles[i]
    const a = points[i]
    const b = [a[0] + Math.sin(angle) * lengths[i], a[1] + Math.cos(angle) * lengths[i]]
    points.push(b)
    gaps.push(clearance(a, b, shoulder, radii[i]))
  }
  const tip = Math.hypot(points[3][0] - shoulder[0], points[3][1] - shoulder[1]) - shoulderRadius - radii[2]
  return {points, shoulder, gaps, tip, gap: Math.min(...gaps), offset}
}

export function solve(t, mode, sharp = false) {
  return correct(pose(t, sharp), mode)
}

export function correct(input, mode) {
  const initial = evaluate(input)
  if (mode === 'raw') return initial
  if (mode !== 'tip' && mode !== 'chain') throw new RangeError('Unknown mode')
  const key = mode === 'tip' ? 'tip' : 'gap'
  if (initial[key] >= margin) return initial
  let low = 0, high = maxTurn
  let clear = evaluate(input, high)
  if (clear[key] < margin) throw new Error('No clear pose within the root limit')
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) * 0.5
    const test = evaluate(input, mid)
    if (test[key] >= margin) {
      high = mid
      clear = test
    } else low = mid
  }
  return clear
}

export const geometry = {lengths, radii, shoulderRadius, margin, maxTurn}

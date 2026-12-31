// Millimetres. Scaled rest lengths of the four links of the first tie guide.
const guide = [55.72, 49.0701, 48.9223, 46.0266].map(n => n * 1.74056244)
const frames = 120
const steps = 4
const iterations = 8
const round = n => Number(n.toFixed(6))

function obstacle(time) {
  return {x: 140 + 28 * Math.sin(time * Math.PI / 60),
    y: 100 * Math.cos(time * Math.PI / 60)}
}

function closest(a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  const t = length2 ? Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / length2)) : 0
  const x = a.x + t * dx
  const y = a.y + t * dy
  const distance = Math.hypot(x, y)
  return {t, distance, nx: distance ? x / distance : 0, ny: distance ? y / distance : -1}
}

// Bound the speed of every point on the segment by its faster endpoint.
function sweep(a, b, from, to, radius) {
  function motion(p) {
    const x = p.oldX - from.x
    const y = p.oldY - from.y
    return {x, y, dx: p.x - to.x - x, dy: p.y - to.y - y}
  }
  const u = motion(a)
  const v = motion(b)
  const speed = Math.max(Math.hypot(u.dx, u.dy), Math.hypot(v.dx, v.dy))
  if (!speed) return
  let time = 0
  while (time <= 1) {
    const hit = closest({x: u.x + time * u.dx, y: u.y + time * u.dy},
      {x: v.x + time * v.dx, y: v.y + time * v.dy})
    const gap = hit.distance - radius
    if (gap <= 0.001) return hit
    time += gap / speed
  }
}

function push(a, b, hit, depth) {
  if (depth <= 0) return
  const wa = a.weight * (1 - hit.t)
  const wb = b.weight * hit.t
  const scale = depth / (wa * (1 - hit.t) + wb * hit.t)
  a.x += wa * scale * hit.nx
  a.y += wa * scale * hit.ny
  b.x += wb * scale * hit.nx
  b.y += wb * scale * hit.ny
}

function simulate(radius, subdivisions, mode) {
  const lengths = guide.flatMap(n => Array(subdivisions).fill(n / subdivisions))
  const points = [{x: 0, y: 0, weight: 0}]
  for (const length of lengths) points.push({x: points.at(-1).x + length, y: 0, weight: 1})
  const links = lengths.map((length, i) => ({a: points[i], b: points[i + 1], length}))
  const contacts = mode === 'segment' ? links : points.slice(1).map(a => ({a, b: a}))
  const samples = []
  let peak = 0
  let overlap = 0
  let vertexOverlap = 0
  let framesOver = 0
  let hiddenFrames = 0
  const dt = 1 / (60 * steps)
  for (let frame = 1; frame <= frames; frame++) {
    let extension = 0
    let residual = 0
    let vertex = 0
    for (let step = 0; step < steps; step++) {
      const time = frame - 1 + step / steps
      const from = obstacle(time)
      const to = obstacle(time + 1 / steps)
      const relative = p => ({x: p.x - to.x, y: p.y - to.y})
      for (const p of points) {
        const vx = (p.x - (p.oldX ?? p.x)) * 0.98
        const vy = (p.y - (p.oldY ?? p.y)) * 0.98
        p.oldX = p.x
        p.oldY = p.y
        p.x += vx * p.weight
        p.y += (vy + 9810 * dt * dt) * p.weight
      }
      for (const {a, b} of contacts) {
        const hit = sweep(a, b, from, to, radius)
        if (!hit) continue
        const x = a.x + hit.t * (b.x - a.x) - to.x
        const y = a.y + hit.t * (b.y - a.y) - to.y
        push(a, b, hit, radius - x * hit.nx - y * hit.ny)
      }
      for (let pass = 0; pass < iterations; pass++) {
        for (const {a, b, length} of links) {
          const dx = b.x - a.x
          const dy = b.y - a.y
          const distance = Math.hypot(dx, dy)
          const ratio = (distance - length) / (distance * (a.weight + b.weight))
          a.x += dx * ratio * a.weight
          a.y += dy * ratio * a.weight
          b.x -= dx * ratio * b.weight
          b.y -= dy * ratio * b.weight
        }
        for (const {a, b} of contacts) {
          const hit = closest(relative(a), relative(b))
          push(a, b, hit, radius - hit.distance)
        }
      }
      for (const {a, b, length} of links) {
        extension = Math.max(extension, 100 * (Math.hypot(a.x - b.x, a.y - b.y) / length - 1))
        residual = Math.max(residual, radius - closest(relative(a), relative(b)).distance)
      }
      for (const p of points) vertex = Math.max(vertex, radius - Math.hypot(p.x - to.x, p.y - to.y))
    }
    peak = Math.max(peak, extension)
    overlap = Math.max(overlap, residual)
    vertexOverlap = Math.max(vertexOverlap, vertex)
    if (residual > 0.1) framesOver++
    if (residual > 0.1 && vertex <= 0.1) hiddenFrames++
    samples.push([round(extension), round(residual), round(vertex)])
  }
  return {radius, subdivisions, mode, peakExtensionPct: round(peak),
    residualMm: round(overlap), vertexMm: round(vertexOverlap), framesOver, hiddenFrames, samples}
}

export function run() {
  const results = []
  for (const radius of [60, 8]) {
    for (const divisions of [1, 4]) {
      for (const mode of ['vertex', 'segment']) results.push(simulate(radius, divisions, mode))
    }
  }
  return {frames, steps, iterations, restMm: guide.map(round), sampleColumns:
    ['extensionPct', 'residualMm', 'vertexMm'], results}
}

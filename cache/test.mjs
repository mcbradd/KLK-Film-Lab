// Segment solver from FilmLab/strip/test.mjs, fixed to the coarse 60 mm case.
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

const subdivisions = 1
const radius = 60
const dt = 1 / (60 * steps)

function createGuide() {
  const lengths = guide.flatMap(n => Array(subdivisions).fill(n / subdivisions))
  const points = [{x: 0, y: 0, weight: 0}]
  for (const length of lengths) points.push({x: points.at(-1).x + length, y: 0, weight: 1})
  const links = lengths.map((length, i) => ({a: points[i], b: points[i + 1], length}))
  return {points, links}
}

function advance({points, links}, frame) {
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
    for (const {a, b} of links) {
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
      for (const {a, b} of links) {
        const hit = closest(relative(a), relative(b))
        push(a, b, hit, radius - hit.distance)
      }
    }
  }
}

function save(points, target) {
  for (const [index, p] of points.entries()) {
    target[2 * index] = p.x
    target[2 * index + 1] = p.y
  }
}

function error(points, sample) {
  return Math.max(...points.map((p, index) =>
    Math.hypot(p.x - sample[2 * index], p.y - sample[2 * index + 1])))
}

export function run() {
  const state = createGuide()
  const stride = state.points.length * 2
  const cache = new Float32Array((frames + 1) * stride)
  const reference = new Float64Array(cache.length)
  const history = []
  const start = performance.now()
  for (let frame = 0; frame <= frames; frame++) {
    if (frame) advance(state, frame)
    save(state.points, reference.subarray(frame * stride))
    save(state.points, cache.subarray(frame * stride))
    history.push(state.points.map(p => ({...p})))
  }
  const bakeMs = performance.now() - start
  // 73 is coprime to 121, so every frame is visited exactly once.
  const seeks = Array.from({length: frames + 1}, (_, i) => (i * 73 + frames) % (frames + 1))
  let replayError = 0
  let cacheError = 0
  let resumeError = 0
  let positionOnlyError = 0
  let replaySteps = 0
  const replayStart = performance.now()
  for (const frame of seeks) {
    const replay = createGuide()
    for (let i = 1; i <= frame; i++) advance(replay, i)
    replaySteps += steps * frame
    replayError = Math.max(replayError, error(replay.points, reference.subarray(frame * stride)))
  }
  const replayMs = performance.now() - replayStart
  const buffer = new Float32Array(stride)
  function read(frame) {
    buffer.set(cache.subarray(frame * stride, (frame + 1) * stride))
  }
  const readStart = performance.now()
  for (const frame of seeks) {
    read(frame)
    cacheError = Math.max(cacheError, error(history[frame], buffer))
  }
  const cachedMs = performance.now() - readStart
  for (const frame of seeks) {
    if (frame === frames) continue
    const next = reference.subarray((frame + 1) * stride)
    const resumed = createGuide()
    for (const [index, p] of resumed.points.entries()) Object.assign(p, history[frame][index])
    advance(resumed, frame + 1)
    resumeError = Math.max(resumeError, error(resumed.points, next))
    const reset = createGuide()
    read(frame)
    for (const [index, p] of reset.points.entries()) {
      p.x = buffer[2 * index]
      p.y = buffer[2 * index + 1]
    }
    advance(reset, frame + 1)
    positionOnlyError = Math.max(positionOnlyError, error(reset.points, next))
  }
  return {
    frames, steps, iterations, radius, restMm: guide.map(round), seeks: seeks.length,
    bakeSteps: frames * steps, replaySteps, cachedSteps: 0,
    cacheBytes: cache.byteLength, fullStateFloat64Bytes: reference.byteLength * 2,
    replayErrorMm: round(replayError), cacheErrorMm: round(cacheError),
    resumeErrorMm: round(resumeError), positionOnlyErrorMm: round(positionOnlyError),
    bakeMs: round(bakeMs), replayMs: round(replayMs), cachedMs: round(cachedMs)
  }
}

import {solve, geometry, duration} from './solver.mjs'
const byId = id => document.getElementById(id)
const slider = byId('time')
const play = byId('play')
const sharp = byId('sharp')
let playing = false, start = 0, handle = 0
function draw(mode, frame, fast) {
  const canvas = byId(mode)
  const ctx = canvas.getContext('2d')
  const sample = solve(frame, mode, fast)
  const {points, shoulder, gaps, gap, tip} = sample
  const scale = canvas.width / 330
  ctx.setTransform(scale, 0, 0, scale, scale * 29, scale * 25)
  ctx.clearRect(-29, -25, 330, 330)
  function disk(center, size, color) {
    ctx.beginPath()
    ctx.arc(...center, size, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  disk(shoulder, geometry.shoulderRadius, '#ddd7cd')
  disk(shoulder, 3, '#89765c')
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = gaps[i] < 0 ? '#c04a40' : '#243847'
    ctx.lineWidth = geometry.radii[i] * 2
    ctx.beginPath()
    ctx.moveTo(...points[i])
    ctx.lineTo(...points[i + 1])
    ctx.stroke()
  }
  for (const p of points) disk(p, 3, '#fefbf6')
  disk(points[0], 5, '#deaf4b')
  const text = byId(mode + 'Gap')
  text.dataset.hit = String(gap < 0)
  text.textContent = gap.toFixed(2) + ' mm'
  text.title = 'Tip clearance ' + tip.toFixed(2) + ' mm'
  canvas.dataset.gap = gap.toFixed(6)
}
function display(value) {
  const t = Math.round(value * 16) / 16
  slider.value = String(t)
  byId('frame').textContent = t.toFixed(3) + ' / 48'
  for (const mode of ['raw','tip','chain']) draw(mode, t, sharp.getAttribute('aria-pressed') === 'true')
}
function stop() {
  playing = false
  cancelAnimationFrame(handle)
  play.textContent = 'Play'
}
function animate(now) {
  if (!playing) return
  const t = Math.min(duration, (now - start) * 0.024)
  display(t)
  if (t >= duration) stop()
  else handle = requestAnimationFrame(animate)
}
play.onclick = () => {
  if (playing) return stop()
  playing = true
  play.textContent = 'Pause'
  start = performance.now() - (+slider.value === duration ? 0 : +slider.value / .024)
  handle = requestAnimationFrame(animate)
}
slider.oninput = () => {stop(); display(+slider.value)}
sharp.onclick = () => {
  stop()
  const fast = sharp.getAttribute('aria-pressed') !== 'true'
  sharp.setAttribute('aria-pressed', String(fast))
  display(fast ? 9.5 : 12.5)
}
byId('contact').onclick = () => {
  stop()
  const fast = sharp.getAttribute('aria-pressed') === 'true'
  let minGap = Infinity, frame = 0
  for (let i = 0; i <= duration * 16; i++) {
    const {gap} = solve(i / 16, 'raw', fast)
    if (gap < minGap) { minGap = gap; frame = i / 16 }
  }
  display(frame)
}
function resize() {
  for (const canvas of document.querySelectorAll('canvas')) {
    const size = Math.ceil(canvas.clientWidth * Math.min(2, devicePixelRatio))
    canvas.width = canvas.height = size
  }
  display(+slider.value)
}
window.addEventListener('resize', resize)
resize()

import {begin, position, lastFrame} from './clock.mjs'
const byId = id => document.getElementById(id)
const hold = byId('held')
const interval = byId('interval')
const rate = byId('rate')
const table = byId('rows')
const message = byId('message')
let generation = 0
function values() {
  return {held: +hold.value, speed: +rate.value, intervalMs: +interval.value}
}
function sample(segment, label, stamp) {
  const row = table.insertRow()
  const elapsed = stamp - segment.origin
  const raw = position(segment, stamp, false)
  const fixed = position(segment, stamp, true)
  for (const value of [label, elapsed.toFixed(2), raw.toFixed(3), fixed.toFixed(3)]) {
    row.insertCell().textContent = value
  }
  row.cells[2].dataset.reversed = String(raw < segment.held)
  row.dataset.elapsed = String(elapsed)
  row.dataset.raw = String(raw)
  row.dataset.clamped = String(fixed)
}
function reset() {
  generation++
  table.replaceChildren()
  byId('frame').textContent = hold.value
  if (+hold.value === lastFrame) {
    message.textContent = 'Frame 360 is the endpoint. Choose an earlier frame to resume.'
    return false
  }
  return true
}
function simulated() {
  if (!reset()) return
  const {held, speed, intervalMs} = values()
  const segment = begin(held, 2000, speed)
  sample(segment, 'First', 2000 - intervalMs)
  sample(segment, 'Next', 2000 + intervalMs)
  message.textContent = 'Simulated timestamps. The clamp preserves the hold when elapsed time is negative.'
}
function live() {
  if (!reset()) return
  const {held, speed} = values()
  const ticket = generation
  let segment, initialStamp
  message.textContent = 'Waiting for two callbacks in the same rendering cycle.'
  requestAnimationFrame(stamp => {
    if (ticket !== generation) return
    initialStamp = stamp
    segment = begin(held, performance.now(), speed)
  })
  requestAnimationFrame(stamp => {
    if (ticket !== generation) return
    sample(segment, 'First', stamp)
    requestAnimationFrame(next => {
      if (ticket !== generation) return
      sample(segment, 'Next', next)
      const group = stamp === initialStamp ? 'Shared timestamp' : 'Different timestamps'
      message.textContent = group + '. The first callback stored the resume time. The second read the frame timestamp.'
    })
  })
}
byId('run').onclick = simulated
byId('native').onclick = live
hold.oninput = interval.onchange = rate.onchange = simulated
simulated()

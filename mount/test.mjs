import {samples, seams} from './input.mjs'

const held = samples.filter(row => row[0] >= 15)
const peak = (rows, column) => rows.reduce((a, b) => a[column] >= b[column] ? a : b)

function measure(index) {
  const column = 1 + index * 4
  const drift = peak(held, column)
  const post = held.slice(1)
  const acceleration = peak(post, column + 2)
  const half = held.find(row => row[0] === 15.5)
  return {
    peakDriftMm: drift[column],
    driftFrame: drift[0],
    peakTipStepMm: peak(held, column + 1)[column + 1],
    catchAccelerationMps2: held[0][column + 2],
    peakAfterCatchMps2: acceleration[column + 2],
    peakAfterCatchFrame: acceleration[0],
    halfFrameAccelerationMps2: half[column + 2],
    maxAimChangeDeg: peak(held, column + 3)[column + 3],
    tipSeamMm: seams.map(row => row[3 + index])
  }
}

export function run() {
  const baked = measure(0)
  const live = measure(1)
  const fixedWrist = measure(2)
  const keyedWrist = measure(3)
  if (held.length !== 1696 || live.peakDriftMm || fixedWrist.peakDriftMm ||
      keyedWrist.peakDriftMm || baked.peakDriftMm <= 0 || keyedWrist.maxAimChangeDeg > 1) {
    throw Error('Unexpected r07 mount measurements')
  }
  return {
    samples: held.length,
    stepFrames: 1/32,
    seamFrames: seams.map(row => row[0]),
    palmSeamMm: seams.map(row => row[1]),
    liveGripSeamMm: seams.map(row => row[2]),
    baked, live, fixedWrist, keyedWrist
  }
}

import input from './input.mjs'

const distance = (a,b) => Math.hypot(...a.map((x,i) => x-b[i]))
const metrics = ({frames,sha256}) => {
  const whole = frames.filter((_,i) => i%4 === 0)
  const steps = (rows,key) => rows.slice(1).map((r,i) => distance(r[key],rows[i][key]))
  const gaps = rows => rows.map(r => distance(r.tip,r.contact))
  return {
    sha256,
    gapMm:gaps(whole),
    wristStepMm:steps(whole,'wrist'),
    elbowStepMm:steps(whole,'elbow'),
    quarterFrameGapMm:gaps(frames),
    quarterFrameWristStepMm:steps(frames,'wrist'),
    quarterFrameElbowStepMm:steps(frames,'elbow')
  }
}

export function run() {
  const a = input['06'].frames
  const b = input['07'].frames
  if (a.length !== 29 || b.length !== a.length) throw Error('Missing samples')
  const maxDeltaMm = {}
  for (const key of ['wrist','elbow','tip','contact']) {
    maxDeltaMm[key] = Math.max(...a.map((r,i) => distance(r[key],b[i][key])))
    if (maxDeltaMm[key] !== 0) throw Error('Unexpected change in '+key)
  }
  return {fps:24, samplesPerFrame:4, maxDeltaMm, r06:metrics(input['06']), r07:metrics(input['07'])}
}

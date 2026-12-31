import input from './input.mjs'

const add = (a,b) => a.map((x,i) => x+b[i])
const sub = (a,b) => a.map((x,i) => x-b[i])
const scale = (a,s) => a.map(x => x*s)
const dot = (a,b) => a.reduce((sum,x,i) => sum+x*b[i],0)
const length = a => Math.hypot(...a)
const distance = (a,b) => length(sub(a,b))
const rotate = (matrix,v) => matrix.map(row => dot(row,v))
const reject = (v,axis) => sub(v,scale(axis,dot(v,axis)))
const unit = v => {
  const size = length(v)
  if (size < 1e-8) throw new Error('Degenerate arm direction or pole')
  return scale(v,1/size)
}
const peak = (rows,key) => Math.max(...rows.map(row => row[key]))
const first = input.frames[0]
const upper = distance(first.shoulder,first.elbow)
const lower = distance(first.elbow,first.wrist)

function solve(frame,weight,extension) {
  const {shoulder, elbow, wrist, cuff, contact, tip} = frame
  if (weight === 0) {
    const pole = unit(reject(sub(elbow,shoulder),unit(sub(wrist,shoulder))))
    return {elbow, pole, gap:distance(tip,contact), deficit:0, error:0, boneError:0, wristShift:0}
  }
  const offset = sub(tip,wrist)
  // Hold the initial thumb offset in the cuff frame and leave the hand pose authored.
  const lockedTip = add(contact,rotate(cuff,scale(first.offset,extension)))
  const desiredTip = add(tip,scale(sub(lockedTip,tip),weight))
  const target = sub(desiredTip,offset)
  const ray = sub(target,shoulder)
  const axis = unit(ray)
  const reach = Math.max(Math.abs(upper-lower), Math.min(upper+lower,length(ray)))
  const pole = unit(reject(sub(elbow,shoulder),axis))
  const along = (upper**2 + reach**2 - lower**2)/(2*reach)
  const bend = Math.sqrt(Math.max(0,upper**2-along**2))
  const solvedElbow = add(shoulder,add(scale(axis,along),scale(pole,bend)))
  const solvedWrist = add(shoulder,scale(axis,reach))
  const solvedTip = add(solvedWrist,offset)
  const deficit = Math.abs(length(ray)-reach)
  return {
    elbow:solvedElbow, pole, deficit,
    gap:distance(solvedTip,contact),
    error:distance(solvedTip,desiredTip),
    boneError:Math.max(Math.abs(distance(shoulder,solvedElbow)-upper),
                       Math.abs(distance(solvedElbow,solvedWrist)-lower)),
    wristShift:distance(wrist,solvedWrist)
  }
}

function measure(weights,extension=0) {
  const rows = weights.map((weight,i) => solve(input.frames[i],weight,extension))
  const steps = rows.slice(1).map((row,i) => distance(row.elbow,rows[i].elbow))
  const poleTurns = rows.slice(1).map((row,i) => Math.acos(Math.max(-1,Math.min(1,
    dot(row.pole,rows[i].pole))))*180/Math.PI)
  const error = Math.max(...rows.map(row => Math.abs(row.error-row.deficit)))
  if (!Number.isFinite(error) || error > 1e-6 || peak(rows,'boneError') > 1e-6) {
    throw new Error('Arm reconstruction failed')
  }
  return {
    gapMm:rows.map(row => row.gap), elbowStepMm:steps,
    peakElbowStepMm:Math.max(...steps),
    peakPoleTurnDegrees:Math.max(...poleTurns),
    unreachable:rows.filter(row => row.deficit > 1e-6).length,
    peakDeficitMm:peak(rows,'deficit'), peakBoneErrorMm:peak(rows,'boneError'),
    wristShiftMm:rows.map(row => row.wristShift), peakErrorBeyondReachMm:error
  }
}

export function run() {
  const authored = measure([0,0,0,0,0,0,0,0])
  const hold = measure([1,1,1,1,1,1,1,1])
  const release = measure([1,1,0.75,0.25,0,0,0,0])
  const overreach = measure([1,1,1,1,1,1,1,1],4)
  if (release.gapMm[1] > 1e-6 || release.wristShiftMm[4] > 1e-6 || !overreach.unreachable) {
    throw new Error('Grip regression')
  }
  return {frames:8, upperMm:upper, lowerMm:lower, authored, hold, release, overreach}
}

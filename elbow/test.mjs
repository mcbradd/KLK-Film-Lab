import input from './input.mjs'

const sub = (a,b) => a.map((x,i) => x-b[i])
const add = (a,b) => a.map((x,i) => x+b[i])
const scale = (a,s) => a.map(x => x*s)
const dot = (a,b) => a.reduce((sum,x,i) => sum+x*b[i],0)
const length = a => Math.hypot(...a)
const distance = (a,b) => length(sub(a,b))
const unit = a => {
  if (length(a) < 1e-8) throw new Error('Undefined direction')
  return scale(a,1/length(a))
}
const frames = input.frames
const first = frames[0]
const upper = distance(first.shoulder,first.elbow)
const lower = distance(first.wrist,first.elbow)

function circle({shoulder,wrist}) {
  const reach = distance(shoulder,wrist)
  const axis = unit(sub(wrist,shoulder))
  const along = (upper**2 + reach**2 - lower**2)/(2*reach)
  const radius = Math.sqrt(upper**2 - along**2)
  if (!(radius > 0)) throw new Error('Unreachable or straight arm')
  return {axis,center:add(shoulder,scale(axis,along)),radius}
}

function project(point,{axis,center,radius}) {
  const delta = sub(point,center)
  const radial = sub(delta,scale(axis,dot(delta,axis)))
  return add(center,scale(unit(radial),radius))
}

function smooth(circles,limit) {
  const points = frames.map(f=>f.elbow)
  // Minimize the three squared second differences involving each free point.
  for (let pass=0; pass<24; pass++) {
    for (let i=5; i<=10; i++) {
      const neighbors = add(points[i-1],points[i+1])
      const outer = add(points[i-2],points[i+2])
      const desired = scale(sub(scale(neighbors,4),outer),1/6)
      const original = frames[i].elbow
      const candidate = project(desired,circles[i])
      if (distance(candidate,original) <= limit) {
        points[i] = candidate
        continue
      }
      let low = 0
      let high = 1
      for (let n=0; n<32; n++) {
        const fraction = (low+high)/2
        const point = project(add(original,scale(sub(candidate,original),fraction)),circles[i])
        if (distance(point,original) <= limit) {
          points[i] = point
          low = fraction
        } else {
          high = fraction
        }
      }
    }
  }
  return points
}

function measure(elbows) {
  const velocity = elbows.slice(1).map((point,i) => sub(point,elbows[i]))
  const steps = velocity.map(length)
  const acceleration = velocity.slice(1).map((v,i) => distance(v,velocity[i]))
  const shift = elbows.map((point,i) => distance(point,frames[i].elbow))
  const errors = frames.map(({shoulder,wrist},i) => Math.max(
    Math.abs(distance(shoulder,elbows[i])-upper),Math.abs(distance(wrist,elbows[i])-lower)))
  const wrist = frames.map(({wrist,shoulder},i) => add(elbows[i],
    scale(unit(sub(wrist,elbows[i])),lower)))
  const gapError = frames.map(({tip,contact,wrist:original},i) =>
    Math.abs(distance(add(tip,sub(wrist[i],original)),contact)-distance(tip,contact)))
  return {
    stepMm:steps, accelerationMmPerFrameSquared:acceleration, shiftMm:shift,
    peakStepMm:Math.max(...steps), peakAcceleration:Math.max(...acceleration),
    peakShiftMm:Math.max(...shift), peakBoneErrorMm:Math.max(...errors),
    peakGapChangeMm:Math.max(...gapError), peakWristChangeMm:Math.max(...wrist.map((p,i)=>distance(p,frames[i].wrist)))
  }
}

export function run() {
  const circles = frames.map(circle)
  const originals = frames.map(f=>f.elbow)
  const authored = measure(originals)
  const trials = [15,30,60].map(limitMm => {
    const trial = measure(smooth(circles,limitMm))
    if (!(trial.peakShiftMm <= limitMm && trial.peakBoneErrorMm < 0.001 &&
          trial.peakGapChangeMm < 0.001 && trial.peakWristChangeMm < 0.001 &&
          trial.peakStepMm <= authored.peakStepMm && trial.peakAcceleration <= authored.peakAcceleration &&
          trial.shiftMm.every((shift,i)=> (i>=5 && i<=10) || shift===0))) {
      throw new Error('Elbow guardrail failed')
    }
    return {limitMm,...trial}
  })
  const reachMm = frames.map(f=>distance(f.shoulder,f.wrist))
  const gapMm = frames.map(f=>distance(f.tip,f.contact))
  const wristStepMm = frames.slice(1).map((f,i)=>distance(f.wrist,frames[i].wrist))
  const axisTurn = circles.slice(1).map((c,i)=>Math.acos(Math.min(1,dot(c.axis,circles[i].axis)))*180/Math.PI)
  const minimumReserveMm = upper+lower-Math.max(...reachMm)
  if (!(minimumReserveMm > 0 && Math.abs(authored.stepMm[6]-120.802)<0.001)) {
    throw new Error('Unexpected arm sample')
  }
  return {fps:input.fps,upperMm:upper,lowerMm:lower,reachMm,minimumReserveMm,gapMm,wristStepMm,
          axisTurnDegrees:axisTurn,authored,trials}
}

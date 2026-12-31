import evidence from './samples.mjs'

function summarize(samples) {
  const contacts = samples.flatMap(s=>Object.values(s.contacts))
  const sum = key => contacts.reduce((total,c)=>total+c[key],0)
  const frames = predicate => samples.filter(s=>Object.values(s.contacts).some(predicate)).length
  return {
    samples:samples.length,
    bankContactFrames: samples.filter(s=>Object.keys(s.contacts).some(k=>k.includes('/ 05'))).length,
    gorgetContactFrames: samples.filter(s=>Object.keys(s.contacts).some(k=>k.includes('Gorget'))).length,
    inside40mm:frames(c=>c.inside),
    outside40mm:frames(c=>c.outside),
    maxPivotRadiusMM:Math.max(...contacts.map(c=>c.maxMM)),
    segments:sum('segments'),
    segmentsOnStraddlingFaces:sum('straddlingFace'),
    summedLengthMM:+sum('lengthMM').toFixed(2),
    rearViews:samples.filter(s=>s.visible).map(({frame,tested,visible})=>({frame,tested,visible}))
  }
}

export function run() {
  const {original,stagger,...meta} = evidence
  return {...meta,original:summarize(original),stagger:summarize(stagger)}
}

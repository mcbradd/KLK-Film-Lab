import evidence from './samples.mjs'

const round=x=>+x.toFixed(5)
const range=values=>[round(Math.min(...values)),round(Math.max(...values))]
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
export function run(){
  const {rows,...meta}=evidence
  if(rows.length!==829||meta.maxTransform>1e-6||meta.maxSkinCheck>1e-9||
    rows.some((r,i)=>i&&r[0]<=rows[i-1][0]))throw Error('Pose mismatch')
  const ref=rows.find(r=>r[0]===169)[2]
  const speeds=fn=>rows.slice(1).map((r,i)=>fn(r,rows[i])*24/(r[0]-rows[i][0]))
  const max=fn=>round(Math.max(...speeds(fn)))
  const lengthSpeed=fn=>max((a,b)=>Math.abs(fn(a)-fn(b))*.001)
  const attachmentFailures=rows.filter(r=>!r[10]||!r[11]||!r[6].includes('pin')||!r[6].includes('sleeve')).map(r=>r[0])
  const unintended=rows.filter(r=>r[5].length||r[7].length).map(r=>r[0])
  const strokeFailures=rows.filter(r=>r[3]<=0||r[3]>=9.5||r[4]<=0).map(r=>r[0])
  const peakRelativeSpeedMps=max((a,b)=>distance(a[13].map((v,i)=>v-a[14][i]),b[13].map((v,i)=>v-b[14][i]))*.001)
  return {...meta,poses:rows.length,referenceFrame:169,referenceLengthMM:round(ref),
    spanMM:range(rows.map(r=>r[1])),localSpanMM:range(rows.map(r=>r[2])),
    relativeStrainPct:range(rows.map(r=>100*(r[2]/ref-1))),
    localStrokeMM:round(Math.max(...rows.map(r=>r[2]))-Math.min(...rows.map(r=>r[2]))),
    peakSpanSpeedMps:lengthSpeed(r=>r[1]),peakLocalSpanSpeedMps:lengthSpeed(r=>r[2]),
    peakRelativeSpeedMps,peakAngleSpeedDegPerS:max((a,b)=>Math.acos(Math.max(-1,Math.min(1,
      a[12].reduce((sum,v,i)=>sum+v*b[12][i],0))))*180/Math.PI),
    peakEndpointSpeedMps:[13,14].map(i=>max((a,b)=>distance(a[i],b[i])*.001)),
    peakArmLengthSpeedMps:[0,1,2].map(i=>lengthSpeed(r=>r[9][i])),
    overlapLocalMM:range(rows.map(r=>r[3])),minBoreGapLocalMM:round(Math.min(...rows.map(r=>r[4]))),
    maxAttachmentRadiusLocalMM:round(Math.max(...rows.map(r=>r[8]))),
    attachmentFailures,unintended,strokeFailures}
}

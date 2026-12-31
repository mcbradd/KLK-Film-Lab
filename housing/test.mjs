import data from './samples.mjs'

const round=x=>+x.toFixed(6)
const expected=[
  'enamel socket / 02 | Gorget R.001','rail socket / rail R',
  'enamel ball / 02 | Gorget R.001','rail ball / rail R',
  'pin R / 02 | Gorget R.001','sleeve R / rail R',
  'enamel ball / pin R','rail ball / sleeve R'
]
export function run(){
  const {rows,...meta}=data
  if(rows.length!==830||!rows.some(r=>r[0]===270.375)||
    meta.maxTransform>1e-6||meta.maxSkinCheck>1e-9||rows.some((r,i)=>i&&r[0]<=rows[i-1][0]))
    throw Error('Unexpected posing')
  const minPair=i=>[0,1].map(k=>round(Math.min(...rows.map(r=>r[i][k]))))
  const failureFrames=rows.filter(r=>!r[4]||r[5]!==8||r[6]!==8||
    expected.some(k=>!r[1].includes(k))).map(r=>r[0])
  const unintended=rows.filter(r=>r[2].length||r[3].length).map(r=>r[0])
  const baseline=rows.filter(r=>r[12].length).map(r=>r[0])
  const critical=rows.find(r=>r[0]===270.375)
  const conservativeRetentionMM=[.68,1.30].map((r,i)=>round(
    r*Math.cos(Math.PI/16)*Math.cos(Math.PI/24)-[.74,1.36][i]*Math.sin(rows[0][7][i]*Math.PI/180)))
  return {...meta,conservativeRetentionMM,poses:rows.length,criticalFrame:critical[0],
    criticalAngleDeg:round(critical[8]),maxAngleDeg:round(Math.max(...rows.map(r=>r[8]))),
    apertureHalfAnglesDeg:rows[0][7].map(round),minShaftAngleMarginDeg:minPair(9),
    ballCavityLowerBoundMM:minPair(10),retentionRadiusMarginMM:minPair(11),
    attachmentPairs:expected,failureFrames,unintended,baseline}
}

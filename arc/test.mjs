import evidence from './samples.mjs'

const round=x=>+x.toFixed(5)
export function run(){
  const {rows,...meta}=evidence
  const requested=rows.filter(r=>r[0]*64%1===0)
  const finer=rows.filter(r=>r[0]*64%1!==0)
  if(rows.length!==789||requested.length!==749||finer.length!==40||
    rows.some((r,i)=>i&&r[0]<=rows[i-1][0])||
    meta.maxTransform>1e-6||meta.maxSkinCheck>1e-9||meta.three!=='188')
    throw Error('Invalid sample grid or pose transforms')
  const hits=(group,i)=>group.filter(r=>Object.keys(r[i]).length).map(r=>r[0])
  const length=(group,i)=>round(group.reduce((sum,r)=>sum+
    Object.values(r[i]).reduce((total,v)=>total+v.lengthMM,0),0))
  const max=i=>Math.max(...rows.map(r=>r[i]))
  const failures=rows.filter(r=>r[7]!==8||r[8]!==8||!r[9]||!r[10]||r[11].length||r[15]>0).map(r=>r[0])
  const speed=rows.slice(1).map((r,i)=>Math.hypot(r[1]-rows[i][1],r[2]-rows[i][2])*0.024/(r[0]-rows[i][0]))
  return {...meta,poses:rows.length,requestedPoses:requested.length,intermediatePoses:finer.length,
    straightHits:hits(rows,13),arcHits:hits(rows,12),
    requestedHits:hits(requested,12),intermediateHits:hits(finer,12),
    straightLengthMM:length(rows,13),arcLengthMM:length(rows,12),
    peakBendMM:round(Math.max(...rows.map(r=>Math.hypot(r[1],r[2])))),
    peakSampleSpeedMps:round(Math.max(...speed)),
    peakLengthIncreasePct:round(100*Math.max(...rows.map(r=>r[3]/r[4]-1))),
    maxRadiusErrorMM:max(5),maxEndpointErrorMM:max(6),
    minForwardDot:Math.min(...rows.map(r=>r[14])),failures}
}

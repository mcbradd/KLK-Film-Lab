import evidence from './samples.mjs'

const round=n=>+n.toFixed(4)
export function run(){
  const {rows,...meta}=evidence
  if(rows.length!==789||meta.maxTransform>1e-6||meta.maxSkinCheck>1e-9||
    rows.some((r,i)=>i&&r[0]<=rows[i-1][0]))throw Error('Pose mismatch')
  const requested=rows.filter(r=>r[0]*64%1===0)
  const contactFrames=(group,i)=>group.filter(r=>r[i]>0).map(r=>r[0])
  const sum=i=>round(rows.reduce((total,r)=>total+r[i],0))
  const failures=rows.filter(r=>!r[7]).map(r=>r[0])
  const changes=rows.filter(r=>r[4].length)
  const addedPairs=[...new Set(changes.flatMap(r=>r[4]))]
  const addedFrames=changes.map(r=>r[0])
  const peakSpeedMps=round(Math.max(...rows.slice(1).map((r,i)=>
    4*.024*Math.abs(r[1]-rows[i][1])/(r[0]-rows[i][0]))))
  const stretch=rows.map(r=>r[6])
  return {...meta,poses:rows.length,requestedPoses:requested.length,
    connectorBefore:contactFrames(rows,2),connectorAfter:contactFrames(rows,3),
    requestedBefore:contactFrames(requested,2),requestedAfter:contactFrames(requested,3),
    connectorLengthMM:[sum(2),sum(3)],guideContactLengthMM:[sum(8),sum(9)],
    addedPairs,addedFrames,failures,peakSpeedMps,
    segmentChangePct:[Math.min(...stretch.map(v=>v[0])),Math.max(...stretch.map(v=>v[1]))],
    guideChangePct:[Math.min(...stretch.map(v=>v[2])),Math.max(...stretch.map(v=>v[3]))]}
}

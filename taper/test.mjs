import evidence from './samples.mjs'

const round=n=>+n.toFixed(4)
function summarize(rows,field){
  const hits=rows.filter(row=>Object.keys(row[field]).length)
  return {
    poses:hits.length,
    frames:hits.map(row=>row.frame),
    lengthMM:round(hits.flatMap(row=>Object.values(row[field])).reduce((sum,hit)=>sum+hit.lengthMM,0)),
    pairs:[...new Set(hits.flatMap(row=>Object.keys(row[field])))]
  }
}
export function run(){
  const {rows,keys,actorSHA,wingSHA,sourceSHA,three,maxTransform,maxSkinCheck}=evidence
  const base=rows.filter(({frame:f})=>f%0.25===0||f%0.125===0&&((f>=265.25&&f<=266.25)||(f>=270.625&&f<=272.875)))
  const extra=rows.filter(r=>!base.includes(r))
  if(rows.length!==685||base.length!==585||extra.length!==100||
     new Set(rows.map(r=>r.frame)).size!==685||rows[0].frame!==155||rows.at(-1).frame!==297.5||
     maxTransform>1e-6||maxSkinCheck>1e-9||three!=='188')
    throw Error('Unexpected timing or transforms')
  const failures=rows.filter(r=>!r.valid||r.joins!==8||r.attached!==8||
    r.seatContacts.length!==2||r.seatContacts.some(c=>!c.length)||r.unintended.length||
    r.seatCollisions.length||r.seatUnintended.length||r.origins.some(v=>v!==0)).map(r=>r.frame)
  const newPairs=rows.flatMap(r=>Object.keys(r.actorContacts).filter(pair=>!(pair in r.baseline))
    .map(pair=>[r.frame,pair]))
  const baseline=summarize(rows,'baseline')
  const taper=summarize(rows,'actorContacts')
  const originalSweep={baseline:summarize(base,'baseline'),taper:summarize(base,'actorContacts')}
  return {three,actorSHA,wingSHA,sourceSHA,maxTransform,maxSkinCheck,poses:rows.length,keys,
    originalSweep,baseline,taper,changePercent:round(100*(1-taper.lengthMM/baseline.lengthMM)),
    newPairs,failures}
}

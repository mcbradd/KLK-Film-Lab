import evidence from './samples.mjs'

const round=n=>+n.toFixed(2)
function summarize(rows,field,prefix){
  const hits=rows.map(r=>Object.entries(r[field]).filter(([key])=>key.startsWith(prefix)))
  const frames=rows.filter((r,i)=>hits[i].length).map(r=>r.frame)
  return {poses:frames.length,totalLengthMM:round(hits.flat().reduce((n,[,c])=>n+c.lengthMM,0))}
}
export function run(){
  const {rows,initial,actorSHA,wingSHA,sourceSHA,maxTransform,maxSkinCheck,three}=evidence
  if(rows.length!==286||rows.some((row,i)=>row.frame!==155+i/2||
    row.times[0]!==((row.frame+1)/24)||row.times[1]!==row.frame/24||row.mount.length))
    throw Error('Incomplete or mismatched pose data')
  const groups={gorget:'02',clasp:'03',primaries:'06'}
  const cases=Object.fromEntries(['baseline','changed'].map(field=>[field,
    Object.fromEntries(Object.entries(groups).map(([key,prefix])=>[key,summarize(rows,field,prefix)]))]))
  const connectors=rows.filter(r=>Object.keys(r.connectors).length)
  const newPairs=rows.flatMap(r=>Object.keys(r.changed).filter(k=>!r.baseline[k]).map(k=>[r.frame,k]))
  return {three,actorSHA,wingSHA,sourceSHA,poses:rows.length,
    actorTriangles:initial.reduce((sum,p)=>sum+p[1],0),maxTransform,maxSkinCheck,...cases,
    connectors:{...summarize(rows,'connectors',''),frames:connectors.map(r=>r.frame),
      pairs:[...new Set(connectors.flatMap(r=>Object.keys(r.connectors)))]},newPairs}
}

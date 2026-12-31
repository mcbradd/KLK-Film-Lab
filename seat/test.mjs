import evidence from './samples.mjs'

const round=x=>+x.toFixed(4)
function measure(rows,name){
  const values=rows.map(row=>row.variants[name])
  const contacts=[1,2,3,4].map(i=>values.filter(v=>v[i]>0).length)
  const lengthMM=[1,2,3,4].map(i=>round(values.reduce((sum,v)=>sum+v[i],0)))
  const totalMM=round(lengthMM.reduce((sum,v)=>sum+v,0))
  const offsetMM=[Math.min(...values.map(v=>v[0])),Math.max(...values.map(v=>v[0]))]
  const connectorFrames=rows.filter(r=>r.variants[name][4]>0).map(r=>r.frame)
  return {contacts,lengthMM,totalMM,offsetMM,connectorFrames}
}
export function run(){
  const {rows,actorSHA,wingSHA,three,tracks,maxTransform,maxSkinCheck}=evidence
  if(maxTransform>1e-6||maxSkinCheck>1e-9)throw Error("Pose transform mismatch")
  const half=rows.filter(r=>r.frame%0.5===0)
  const quarter=rows.filter(r=>r.frame%0.5===0.25)
  const eighth=rows.filter(r=>r.frame%0.25!==0)
  if(half.length!==286||quarter.length!==285||eighth.length!==14||
     half.some((r,i)=>r.frame!==155+i*.5)||quarter.some((r,i)=>r.frame!==155.25+i*.5))
    throw Error('Incomplete sample')
  const cases=Object.fromEntries(Object.entries({half,quarter,eighth}).map(([name,group])=>
    [name,Object.fromEntries(['baseline','rear','calm'].map(key=>[key,measure(group,key)]))]))
  const seat=rows.map(r=>r.seat)
  const gapMM=[Math.min(...seat.map(s=>s.gap)),Math.max(...seat.map(s=>s.gap))]
  const missing=seat.filter(s=>!s.actorContacts.length||!s.socketContacts.length).map(s=>s.frame)
  const unintended=seat.filter(s=>s.unintended.length).map(s=>s.frame)
  const peakStepMM=round(Math.max(...half.slice(1).map((r,i)=>Math.abs(r.variants.rear[0]-half[i].variants.rear[0]))))
  const pairNames=[...new Set(rows.flatMap(r=>r.pairs))]
  return {actorSHA,wingSHA,three,maxTransform,maxSkinCheck,tracks,poses:rows.length,
    groups:['gorget','clasp','primaries','connectors'],cases,peakStepMM,pairNames,
    seat:{gapMM,missing,unintended,actor:[...new Set(seat.flatMap(s=>s.actorContacts))],
      socket:[...new Set(seat.flatMap(s=>s.socketContacts))]}}
}

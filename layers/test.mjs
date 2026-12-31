import evidence from './samples.mjs'

const round=x=>+x.toFixed(2)
function summarize({offsets,rows},baseline){
  const count=key=>rows.filter(r=>r[key]>0).length
  const sum=key=>round(rows.reduce((total,r)=>total+r[key],0))
  const shifts=rows.map((r,i)=>r.edges.map((pair,j)=>Math.max(
    ...pair.map((edge,k)=>Math.abs(edge-baseline[i].edges[j][k])))))
  const maxEdgeShiftMM=[0,1,2].map(j=>round(Math.max(...shifts.map(s=>s[j]))))
  return {
    offsetsMM:offsets,
    bankContactFrames:count('bank'),
    gorgetContactFrames:count('gorget'),
    claspContactFrames:count('clasp'),
    bankLengthMM:sum('bank'),
    gorgetLengthMM:sum('gorget'),
    maxEdgeShiftMM,
    samples:rows.filter(r=>[156.5,169,297.5].includes(r.frame)).map(r=>({
      frame:r.frame,bankMM:round(r.bank),gorgetMM:round(r.gorget),
      projectedBoundsMM:r.edges.map(pair=>pair.map(round))
    }))
  }
}
export function run(){
  const {passes,...meta}=evidence
  const [wide,narrow,original]=passes
  const compare=pass=>summarize(pass,original.rows)
  return {...meta,frames:original.rows.length,yawDegrees:[0,45,90],
    original:compare(original),narrow:compare(narrow),wide:compare(wide)}
}

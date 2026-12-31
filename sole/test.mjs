import data from './samples.mjs'

const round=x=>+x.toFixed(4)
const range=a=>[Math.min(...a),Math.max(...a)]
const median=a=>{
  const b=a.slice().sort((x,y)=>x-y)
  return round((b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2)
}
function measure(rows,i){
  const supported=rows.filter(r=>r[i][1]===0)
  const vals=field=>supported.map(r=>r[i][field])
  const feet=vals(0)
  const maxDepth=feet.indexOf(Math.min(...feet))
  return {poses:rows.length,supportPoses:supported.length,
    supportSoleMM:range(feet),allSoleMM:range(rows.map(r=>r[i][0])),
    above10MM:feet.filter(y=>y>10).length,belowMinus10MM:feet.filter(y=>y< -10).length,
    maxDepthFrame:supported[maxDepth].at(0),
    medianAnkleToLowestMM:median(vals(2)),medianAnkleToPatchMM:median(vals(3)),
    maxPatchRadiusFromAnkleMM:Math.max(...vals(4)),maxLowViewDifferencePx:Math.max(...vals(5)),
    maxHypotheticalLightOffsetMM:Math.max(...vals(6))}
}
export function run(){
  const {rows,...meta}=data
  if(rows.length!==1441||rows.some((r,i)=>r[0]!==i/4)||meta.maxAnkleError>1e-7||
     meta.bodyReads.length||meta.receivers.length)throw Error('Invalid stage or clock')
  const groups=Object.fromEntries(['Start','Mid','Final','all'].map(key=>{
    const subset=rows.filter(r=>key==='all'||r[1]===key)
    return [key,{left:measure(subset,2),right:measure(subset,3)}]
  }))
  const both=rows.filter(r=>r[2][1]===0&&r[3][1]===0)
  const discrepancy=both.map(r=>Math.abs(r[2][0]-r[3][0]))
  return {...meta,poses:rows.length,groups,bothSupports:both.length,
    maxSupportHeightDifferenceMM:round(Math.max(...discrepancy)),
    maxSupportHeightDifferenceFrame:both[discrepancy.indexOf(Math.max(...discrepancy))][0]}
}

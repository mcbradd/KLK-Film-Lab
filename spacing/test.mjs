import evidence from './samples.mjs'
import baseline from '../layers/samples.mjs'

export function run(){
  const {passes,...meta}=evidence
  const original=baseline.passes.find(p=>p.offsets.every(x=>x===0)).rows
  if(meta.sha256!==baseline.sha256||!meta.embeddedMatch)throw Error('Wing mismatch')
  const results=passes.map(({spacing,offsets,rows})=>{
    const hits=rows.filter(r=>r.pairs.length)
    const result={spacing,offsets,poses:rows.length,contacts:hits.length,
      frames:hits.map(r=>r.frame),pairs:[...new Set(hits.flatMap(r=>r.pairs))],
      lengthMM:+hits.reduce((sum,r)=>sum+r.bank+r.gorget+r.clasp,0).toFixed(4)}
    if(rows.length===286){
      if(rows.some((r,i)=>r.frame!==original[i].frame))throw Error('Frame mismatch')
      result.maxEdgeShiftMM=[0,1,2].map(j=>+Math.max(...rows.flatMap((r,i)=>
        r.edges[j].map((edge,k)=>Math.abs(edge-original[i].edges[j][k])))).toFixed(3))
    }
    return result
  })
  const fold=results.filter(r=>r.poses===16)
  const full=results.filter(r=>r.poses===286)
  const lower=Math.max(...fold.filter(r=>r.contacts).map(r=>r.spacing))
  const upper=Math.min(...full.filter(r=>!r.contacts).map(r=>r.spacing))
  return {...meta,foldInterval:[282.5,290],sampledBracketMM:[lower,upper],fold,full}
}

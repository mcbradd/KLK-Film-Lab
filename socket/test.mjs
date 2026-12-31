import evidence from './samples.mjs'
import baseline from '../layers/samples.mjs'

const round=x=>+x.toFixed(4)
const expectedJoins=[]
const attachments=[]
const interfaces=[]
for(const side of ['L','R']){
  const foot='foot '+side
  expectedJoins.push(foot+' / rail '+side)
  attachments.push(foot)
  for(const suffix of ['.001','.003'])interfaces.push(foot+' / 02 | Gorget '+side+suffix)
  for(const bank of [1,2,3]){
    const name=bank+' '+side
    const arm='arm '+name
    expectedJoins.push(arm+' / rail '+side)
    attachments.push(arm)
    interfaces.push(arm+' / 06 | Primaries '+name+'.001')
  }
}

export function run(){
  const {rows,sha256,three,embeddedMatch}=evidence
  const original=baseline.passes.find(p=>p.offsets.every(x=>x===0)).rows
  if(!embeddedMatch||sha256!==baseline.sha256||three!=='188'||rows.length!==286||
    rows.some((r,i)=>r.frame!==original[i].frame||r.mount.joints.length!==6))
    throw Error('Mismatched wing sample')
  const missing=rows.filter(({mount:m})=>expectedJoins.some(k=>!m.joins.includes(k))||
    attachments.some(k=>!m.attached.includes(k))).map(r=>r.frame)
  const unintended=rows.filter(({pairs,mount:m})=>pairs.length||m.unintended.length||
    Object.entries(m.interfaces).some(([key,v])=>!interfaces.includes(key)||v>1.5)).map(r=>r.frame)
  const combined=rows.map(r=>r.edges.map(([min,max],i)=>[
    Math.min(min,r.mount.projected[i][0]),Math.max(max,r.mount.projected[i][1])
  ]))
  const maxEdgeShiftMM=[0,1,2].map(j=>round(Math.max(...combined.flatMap((r,i)=>
    r[j].map((edge,k)=>Math.abs(edge-original[i].edges[j][k]))))))
  const travel=rows.slice(1).flatMap((r,i)=>r.mount.joints.map(({relative},j)=>
    Math.hypot(...relative.map((n,k)=>n-rows[i].mount.joints[j].relative[k]))))
  const lengths=rows.flatMap(r=>r.mount.joints.map(j=>j.length))
  return {sha256,three,embeddedMatch,poses:rows.length,offsetsMM:[-50,-86,-122],
    missing,unintended,maxGapMM:Math.max(...rows.flatMap(r=>[...r.mount.origins,...r.mount.joints.map(j=>j.gap)])),
    maxEdgeShiftMM,armLengthMM:[Math.min(...lengths),Math.max(...lengths)],
    peakRelativeMovementMM:round(Math.max(...travel)),
    interfaceLabels:[...new Set(rows.flatMap(r=>Object.keys(r.mount.interfaces)))],
    maxInterfaceRadiusLocalMM:round(Math.max(...rows.flatMap(r=>Object.values(r.mount.interfaces))))}
}

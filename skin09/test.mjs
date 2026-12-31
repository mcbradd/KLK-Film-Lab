import evidence from './samples.mjs'
const round=n=>+n.toFixed(5)
export function run(){
  const {rows,...meta}=evidence
  if(rows.length!==11||meta.three!=='188'||rows.some((r,i)=>r[9]>1e-5||i&&r[0]<=rows[i-1][0]))
    throw Error('Invalid pose or bone transforms')
  const samples=rows.map(([frame,look,vertices,bodyMM,handMM,elbowMM,meanMM,elbowVertices,handVertices,rigidity])=>({
    frame,look,vertices,bodyMM:round(bodyMM),handMM:round(handMM),elbowMM:round(elbowMM),
    meanMM:round(meanMM),elbowVertices,handVertices,rigidity
  }))
  const peaks=Object.fromEntries(['bodyMM','handMM','elbowMM','meanMM'].map(key=>{
    const peak=samples.reduce((a,b)=>a[key]>b[key]?a:b)
    return [key,{frame:peak.frame,look:peak.look,value:peak[key]}]
  }))
  return {...meta,poses:samples.length,maxRigidityError:Math.max(...samples.map(r=>r.rigidity)),peaks,rows:samples}
}

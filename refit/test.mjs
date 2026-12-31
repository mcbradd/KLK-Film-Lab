export async function run(){
  const {bones,rows}=await (await fetch(new URL('./result.json',import.meta.url))).json()
  if(bones!==65 || rows.length!==17 || new Set(rows.map(r=>r.frame)).size!==17)
    throw Error('Incomplete transfer')
  const median=values=>{
    const sorted=values.slice().sort((a,b)=>a-b)
    return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
  }
  const summarize=mode=>{
    const arms=rows.flatMap(r=>[r[mode].Left,r[mode].Right])
    const values=key=>arms.map(arm=>arm[key])
    const catchPose=rows.find(r=>r.frame===15)[mode]
    return {
      medianWristMM:median(values('wrist')),
      medianElevationDegrees:median(values('elevation')),
      medianShoulderMM:median(values('shoulder')),
      catchPalmMM:catchPose.palm,
      catchWristMM:catchPose.Right.wrist,
      peakElbowMM:Math.max(...values('elbow')),
      peakPalmMM:Math.max(...rows.map(r=>r[mode].palm))
    }
  }
  const result={bones,frames:rows.length,naive:summarize('naive'),aligned:summarize('aligned'),
    fitted:summarize('fitted'),contact:summarize('contact')}
  if(result.contact.peakPalmMM>.001 || result.fitted.medianWristMM>.001)
    throw Error('Endpoint mismatch')
  return result
}

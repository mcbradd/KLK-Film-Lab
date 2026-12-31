export async function run(){
  const {rows,patchCount,bindError,headError,cameraError,gazeError}=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  if(rows.length!==1441||headError||cameraError||gazeError)throw new Error('Invalid matched poses')
  const peak=f=>{
    const row=rows.reduce((a,b)=>Math.abs(f(a))>=Math.abs(f(b))?a:b)
    return {frame:row.frame,value:f(row)}
  }
  const mid=rows.find(r=>r.frame===145)
  return {poses:rows.length,patchCount,bindErrorMM:bindError,
    mid:{jawPct:mid.jaw.horizontalPct,neckPct:mid.neck.horizontalPct,originalStrainPct:mid.strainPct,controlStrainPct:mid.fixedNeckStrainPct},
    jawChinMM:peak(r=>r.jaw.chinMM),jawPatchMM:peak(r=>r.jaw.maxMM),smirkPatchMM:peak(r=>r.smirk.maxMM),
    neckChinMM:peak(r=>r.neck.chinMM),neckPatchMM:peak(r=>r.neck.maxMM),
    originalStrainPct:peak(r=>r.strainPct),controlStrainPct:peak(r=>r.fixedNeckStrainPct)}
}

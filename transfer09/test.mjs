export async function run() {
  const read=name=>fetch(new URL(name,import.meta.url)).then(res=>res.json())
  const [trace,verification]=await Promise.all([read('./trace.json'),read('./verification.json')])
  const peak=(rows,index)=>{
    const values=rows.map(r=>r[index])
    const largest=Math.max(...values)
    return {peak:largest,frame:values.indexOf(largest)/trace.samplesPerFrame}
  }
  return {
    samples:trace.rows[0].length,
    incident:trace.incident,
    neighbors:trace.neighbors,
    donorCount:trace.donors.length,
    coincident:trace.donors.filter(d=>d.distanceMM<0.001).length,
    tieWeightError:Math.max(...trace.donors.map(d=>d.maxTieWeightDelta)),
    donorDistanceMM:Math.max(...trace.donors.map(d=>d.distanceMM)),
    ambiguousMM:trace.ambiguousMM,
    nearestVsTrialMM:trace.nearestVsTrialMM,
    unaffectedMM:trace.unaffectedMM,
    headDegrees:trace.angles['mixamorig:Head'].peak,
    neckDegrees:trace.angles['mixamorig:Neck'].peak,
    blendCheckMM:Math.max(...verification.trial.map(row=>row[1])),
    sourceCheckMM:Math.max(...verification.original.map(row=>row[1])),
    modes:trace.rows.map((rows,i)=>({
      id:['original','corrected','alternative'][i],
      seamMM:peak(rows,0),edgeMM:peak(rows,1),neighborMM:peak(rows,2),
      stretch:peak(rows,3).peak,minRatio:Math.min(...rows.map(row=>row[4]))
    }))
  }
}

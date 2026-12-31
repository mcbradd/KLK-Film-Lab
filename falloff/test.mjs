export async function run() {
  const read=name=>fetch(new URL(name,import.meta.url)).then(res=>res.json())
  const [trace,check]=await Promise.all([read('./trace.json'),read('./verify.json')])
  const trials=trace.results.map(({radiusMM,points,rows})=>{
    const max=key=>Math.max(...rows.map(row=>row[key]))
    const summary={radiusMM,points}
    for(const key of ['edgePercent','edgeMM','areaPercent','normalDegrees','flips','seamDeltaMM','maxShiftMM','added'])summary[key]=max(key)
    summary.gapMM=Math.min(...rows.filter(row=>'gapMM' in row).map(row=>row.gapMM))
    summary.total=rows.reduce((sum,row)=>sum+row.total,0)
    summary.addedPoses=rows.filter(row=>row.added>0).length
    return summary
  })
  return {frameCount:trace.frames,sourceSha256:trace.hash,verification:check,trials}
}

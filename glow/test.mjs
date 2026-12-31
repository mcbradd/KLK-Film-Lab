export async function run() {
  const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const residual=key=>{
    const rows=t.rows.filter(r=>r.stats[key]).map(r=>r.stats[key])
    const max=field=>Math.max(...rows.map(r=>r[field]))
    return {samples:rows.length,changed:max('changed'),changed8:max('changed8'),changed32:max('changed32'),peak:max('peak')}
  }
  const directed=t.rows.filter(r=>r.yaw===0).sort((a,b)=>a.frame-b.frame)
  return {
    samples:t.rows.length,lightStable:t.rows.every(r=>r.lightStable),
    peakReturnResidual:residual('peakCompare'),lateReturnResidual:residual('lateCompare'),offRepeat:residual('offAgain'),
    directed:directed.map(r=>({frame:r.frame,original:r.stats.authored.changed8,peak:r.stats.peak.changed8,late:r.stats.late.changed8,
      original32:r.stats.authored.changed32,peak32:r.stats.peak.changed32,late32:r.stats.late.changed32})),
    release:t.rows.filter(r=>r.frame===t.manifest.release).map(r=>({yaw:r.yaw,original:r.stats.authored.changed8,peak:r.stats.peak.changed8,late:r.stats.late.changed8})),
    maxWristReturnMM:Math.max(...t.rows.filter(r=>r.frame>=6.2).map(r=>r.points.peak.wristMM))
  }
}

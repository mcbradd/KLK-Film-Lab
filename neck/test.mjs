export async function run() {
  const read=name=>fetch(new URL(name,import.meta.url)).then(r=>r.json())
  const [t,verify]=await Promise.all([read('./trace.json'),read('./verify.json')])
  const min=t.rows.reduce((a,b)=>a.correction.all.minMM<=b.correction.all.minMM?a:b)
  const stats=key=>Math.max(...t.rows.map(r=>r.stats[key]))
  return {frames:t.rows.length,radiusMM:t.radiusMM,vertices:t.affectedVertices.length,triangles:t.affectedFaces.length,
    contacts:t.rows.filter(r=>r.correction.all.proper>0).length,
    minimumMM:min.correction.all.minMM,minimumFrame:min.frame,
    frame285:t.rows.find(r=>r.frame===285).correction.all.minMM,
    edgePercent:stats('edgePercent'),areaPercent:stats('areaPercent'),normalDegrees:stats('normalDegrees'),
    seamDeltaMM:stats('seamDeltaMM'),checks:verify.map(r=>[r.frame,r.before,r.after])}
}

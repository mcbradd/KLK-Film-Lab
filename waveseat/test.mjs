export async function run(){
  const read=file=>fetch(new URL(file+'.json',import.meta.url)).then(r=>r.json())
  const [peak,timed,resolution]=await Promise.all(['peak','timed','resolution'].map(read))
  if(peak.length!==34||timed.length!==204||resolution.length!==34)throw new Error('Missing camera samples')
  const summary=(rows,layout)=>{
    const subset=rows.filter(r=>r.layout===layout)
    const direct=subset.find(r=>r.view==='direct')
    const fit=subset.filter(r=>r.view!=='direct')
    return {radius:direct.radius,directOverlapPct:direct.overlapPct,directOutsidePct:direct.outsidePct,
      directEffectivePct:direct.effectivePct??null,maxFitOverlapPct:Math.max(...fit.map(r=>r.overlapPct)),
      maxFitEffectivePct:direct.effectivePct==null?null:Math.max(...fit.map(r=>r.effectivePct))}
  }
  const compare=rows=>Object.fromEntries(['single','orthogonal'].map(layout=>[layout,summary(rows,layout)]))
  return {frames:6,views:17,wide:compare(peak),thin:compare(timed.filter(r=>r.frame===310)),
    finer:compare(resolution),series:[306,308,310,312,314,316].map(frame=>({frame,...compare(timed.filter(r=>r.frame===frame))}))}
}

export async function run() {
  const read=name=>fetch(new URL(name,import.meta.url)).then(r=>r.json())
  const [t,v,f]=await Promise.all([read('./trace.json'),read('./verify.json'),read('./fine.json')])
  const min=t.rows.reduce((a,b)=>a.clearanceMM<=b.clearanceMM?a:b)
  if(f.source!==t.saved.glb || f.rows.length!==f.count) throw new Error('Fine scan mismatch')
  const fineMin=f.rows.reduce((a,b)=>a.clearanceMM<=b.clearanceMM?a:b)
  const i=f.rows.indexOf(fineMin)
  const fine={frames:f.rows.length,step:f.rows[1].frame-f.rows[0].frame,
    minimumFrame:fineMin.frame,minimumMM:fineMin.clearanceMM,
    previousMM:f.rows[i-1].clearanceMM,nextMM:f.rows[i+1].clearanceMM,
    crossings:f.rows.reduce((n,row)=>n+row.crossings,0),
    localMinima:f.rows.slice(1,-1).filter((r,j)=>r.clearanceMM<=Math.min(f.rows[j].clearanceMM,f.rows[j+2].clearanceMM)).length}
  const summarize=rows=>({poses:rows.length,peakMM:Math.max(...rows.map(row=>row.maxMM)),
    contacts:rows.filter(row=>row.pairs>0).length,adjacentExcluded:rows.reduce((n,row)=>n+row.excludedAdjacent,0)})
  return {fine,sourceVertices:t.saved.sourceVertices,exportVertices:t.saved.exportVertices,
    joints:t.saved.joints,changed:t.changed,maxMoveMM:t.saved.maxMoveMM,
    reopened:t.saved.reopened,reimported:t.saved.reimported,restMM:t.restMM,
    textureDelta:Math.max(...t.textureDiff),weightsMatch:t.weightsMatch,bindMatch:t.bindMatch,
    topologyMatch:t.topologyMatch,frames:t.rows.length,minimumMM:min.clearanceMM,
    minimumFrame:min.frame,frame285:t.rows.find(r=>r.frame===285).clearanceMM,
    contacts:t.rows.filter(r=>r.proper>0).length,blend:summarize(v.blend),glb:summarize(v.glb)}
}

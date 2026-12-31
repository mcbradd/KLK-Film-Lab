export async function run() {
  const data = await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  const rows = data.rows
  if(rows.length!==497 || rows.some((r,i)=>r.frame!==298+i/8)) throw new Error('Incomplete trace')
  const summarize = key => {
    const a = rows.map(r=>r[key])
    const sorted = a.map(r=>r.totalMM).sort((x,y)=>x-y)
    const total = field => a.reduce((s,r)=>s+r[field],0)
    const max = field => Math.max(...a.map(r=>r[field]))
    return {pairs:total('count'),tiny:total('tiny'),large:total('large'),deep:total('deep'),
      medianMM:sorted[248],peakMM:max('totalMM'),longestMM:max('maximumMM'),
      depthProxyMM:max('depthProxyMM'),totalMM:total('totalMM')}
  }
  const delta = row => row.trial.totalMM-row.baseline.totalMM
  const worst = rows.reduce((a,b)=>delta(a)>=delta(b)?a:b)
  return {poses:rows.length,baseline:summarize('baseline'),trial:summarize('trial'),
    added:summarize('added'),removed:summarize('removed'),
    worseFrames:rows.filter(r=>delta(r)>0).length,worstFrame:worst.frame,worstIncreaseMM:delta(worst),
    persistentPairs:data.persistence.map(p=>p.persistent),persistentShare:data.persistentLengthShare}
}

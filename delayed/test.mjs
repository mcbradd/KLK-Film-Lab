export async function run(){
  const {build,runs}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  if(runs.map(r=>r.mode).join()!=='observe,delayed,delayed,observe')throw Error('Incomplete comparison')
  const round=n=>+n.toFixed(2)
  const signatures=runs[0].trace.spans.map(s=>s.sceneSHA)
  const summaries=runs.map(({mode,trace})=>{
    const spans=trace.spans
    if(spans.length!==10||spans.some((s,i)=>signatures[i]!==s.sceneSHA))throw Error('Scene drift')
    const checks=trace.diagnostics?.records||[]
    if(mode==='delayed'&&(checks.length!==22||trace.diagnostics.failures.length||
      checks.some(s=>!s.delayed||!s.checked||!s.linked||!s.vertex||!s.fragment||s.completed>s.checked)))
      throw Error('Missing diagnostics')
    const frames=spans.filter((s,i)=>i===0||i%2===1&&i<9).map(s=>({
      frame:s.frame,wallMS:round(s.wallMS),logMS:round(s.calls.getProgramInfoLog?.totalMS||0),
      parameterMS:round(s.calls.getProgramParameter?.totalMS||0),
      uploadMS:round(s.groups.upload||0)
    }))
    return {mode,readyMS:round(trace.readyMS),verified:checks.length,
      peakCheckMS:round(Math.max(0,...checks.map(s=>s.checked-s.completed))),
      frames,repeatedPeakMS:round(Math.max(...spans.filter((s,i)=>i>0&&i%2===0).map(s=>s.wallMS)))}
  })
  return {build,chrome:runs[0].chrome,runs:summaries}
}

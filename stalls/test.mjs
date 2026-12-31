export async function run(){
  const {build,runs}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  if(runs.length!==7)throw Error('Missing runs')
  const round=x=>+x.toFixed(2)
  const summary=runs.map(({mode,trace})=>{
    const renders=trace.spans.filter(s=>s.phase==='render').slice(-9)
    if(renders.map(s=>s.frame).join()!=='2,2,66,66,156,156,300,300,0')throw Error('Unexpected sequence')
    const frames=renders.filter((s,i)=>i%2===0&&i!==8).map(s=>({
      frame:s.frame,wallMS:round(s.wallMS),logMS:round(s.calls.getProgramInfoLog?.totalMS||0),
      uploadMS:round(s.groups.upload||0),statusMS:round(s.groups.status||0),
      shaderMS:round(s.groups.shader||0),buffersMS:round(s.groups.buffers||0)
    }))
    const prep=trace.spans.filter(s=>s.phase!=='render')
    return {mode,profiled:trace.profiled,readyMS:round(trace.readyMS),
      prepSubmitMS:round(prep.reduce((sum,s)=>sum+s.wallMS,0)),frames,
      repeatedPeakMS:round(Math.max(...renders.filter((s,i)=>i%2).map(s=>s.wallMS)))}
  })
  const signatures=runs[0].trace.spans.filter(s=>s.phase==='render').slice(-9).map(s=>s.sceneSHA)
  if(!runs.every(r=>r.trace.spans.filter(s=>s.phase==='render').slice(-9).every((s,i)=>s.sceneSHA===signatures[i])))
    throw Error('Scene mismatch')
  return {build,chrome:runs[0].chrome,runs:summary}
}

export async function run(){
  const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const round=x=>+x.toFixed(2)
  if(data.runs.length!==5)throw Error('Missing profiles')
  const runs=data.runs.map(r=>{
    const rows=r.trace
    if(rows[0][1]!==0||rows.some((a,i)=>i&&a[1]<rows[i-1][1])||r.lastFrame!==360||r.playing)
      throw Error('Playback discontinuity')
    const gaps=rows.slice(1).map((a,i)=>a[0]-rows[i][0])
    const steps=rows.slice(1).map((a,i)=>a[1]-rows[i][1])
    const primed=r.steps.map(s=>s.frame)
    if(r.interrupted&&(r.reason!=='keydown'||primed.join()!=='2'||r.key!==' '))throw Error('Lost input')
    if(r.mode==='idle'&&!r.interrupted&&(primed.join()!=='2,66,156,300'||r.reason!=='complete'))
      throw Error('Missing idle poses')
    return {mode:r.mode,interrupted:r.interrupted,readyMS:round(r.readyMS),prepMS:round(r.prepMS),
      primed,peakGapMS:round(Math.max(...gaps)),overBudget:gaps.filter(x=>x>1000/24).length,
      peakStep:round(Math.max(...steps)),peakSubmitMS:round(Math.max(...rows.map(a=>a[2]))),
      peakPrimeMS:round(Math.max(0,...r.steps.map(s=>s.submitMS))),posterParity:r.posterParity,
      ...(r.interrupted?{inputDelayMS:round(r.inputDelayMS),pressToRenderMS:round(r.pressToRenderMS)}:{})}
  })
  return {build:data.build,chrome:data.chrome,renderer:data.renderer,resolution:data.resolution,runs}
}

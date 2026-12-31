export async function run(){
  const response = await fetch(new URL('./result.json', import.meta.url))
  if(!response.ok) throw Error('Missing feather comparison')
  const {build, trial, rows, gpu, chrome, errors} = await response.json()
  const views = [[170,135,0],[170,180,0],[175,180,15],[170,0,0]]
  if(errors.length || rows.length!==views.length || build===trial ||
     ![build,trial].every(hash=>/^[a-f0-9]{64}$/.test(hash))) throw Error('Invalid build data')
  const measures = rows.map(({view, samples, weak, interior, luma, detail, control, restored, frontDelta},i)=>{
    if(view.join()!==views[i].join() || !samples || !interior ||
       ![weak,luma,detail].every(series=>series.length===3 && series.every(n=>Number.isFinite(n)&&n>=0)) ||
       weak.some(n=>n>samples)) throw Error('Invalid feather sample')
    const delta = series=>+(series[2]-series[1]).toFixed(2)
    return {view,samples,interior,weakPercent:weak.map(n=>+(100*n/samples).toFixed(1)),
      detailGain:delta(detail),lumaChange:delta(luma),control,restored,frontDelta}
  })
  return {build,trial,gpu,chrome,measures}
}

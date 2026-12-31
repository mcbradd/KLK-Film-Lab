const round=x=>Number(x.toFixed(7))
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)]
function error(row){
 let u=(row.frame-27)/2
 u=u*u*(3-2*u)
 const x=.85-2.26*u,y=.17+.34*u
 const expected=[[x,y,.391*x-.07*y],[x,y,-.275*x-.07*y]]
 return Math.max(...row.eye.map((v,i)=>Math.hypot(...v.map((n,k)=>n-expected[i][k]))))
}
export async function run(){
 const t=await (await fetch(new URL('./metrics.json',import.meta.url))).json()
 const trials=t.runs.map(r=>{
  const active=r.rows.map((row,i)=>({...row,id:i+1})).filter(row=>row.frame>=27&&row.frame<=29)
  const images=active.map(row=>r.images.find(img=>img[0]===row.id))
  if(images.some(i=>!i))throw Error('Missing glance image')
  const gaps=images.slice(1).map((img,i)=>img[1]-images[i][1])
  const gpu=r.rows.map(row=>row.gpuMS).filter(x=>x!==null)
  return {name:r.name,pair:r.pair+1,callbacks:r.rows.length,captures:r.images.length,
    poses:active.map(row=>round(row.frame)),errorMM:active.map(row=>round(error(row))),
    peakErrorMM:round(Math.max(...active.map(error))),captureMS:images.map(img=>img[1]),
    minCaptureGapMS:round(Math.min(...gaps)),maxCaptureGapMS:round(Math.max(...gaps)),
    peakGapMS:round(Math.max(...r.rows.slice(1).map((row,i)=>row.ts-r.rows[i].ts))),
    gpuMedianMS:gpu.length?round(median(gpu)):null,gpuSamples:gpu.length,
    rightEyeStepRGB:images.map(img=>round(img[2][1]))}
 })
 return {build:t.build,actor:t.actor,chrome:t.chrome,resolution:[1920,1080],trials}
}

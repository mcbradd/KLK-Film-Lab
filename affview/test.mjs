const round=x=>Number(x.toFixed(7))
export async function run(){
 const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const candidates=['protected','revised'].map(name=>{
  const scan=t.scans[name]
  const peakMM=Math.max(...scan.rows.map(r=>r[1]))
  const errorMM=Math.max(...scan.rows.map(r=>r[2]))
  const limitMM=name==='protected'?2.8:2.45
  const scrub=t.scrub[name]
  for(const [f,w,mm,err] of scrub){
   const u=Math.max(0,Math.min(1,(300-f)/2))
   const expected=f<298?0:u*u*(3-2*u)
   if(Math.abs(w-expected)>1e-9||err>.0002||(!w&&mm!==0))throw Error('Invalid scrub')
  }
  if(peakMM>limitMM+.0002||errorMM>.0002||scan.rows.length!==513)throw Error('Invalid displacement')
  const views=t.rows.filter(r=>r.name===name).map(r=>({
   view:r.view,frame:r.frame,changed:r.changed,gt10:r.gt10,peak:r.peak,maxMM:round(r.maxMM)
  }))
  if(views.some(r=>r.frame===300&&r.changed!==0))throw Error('Frame 300 did not restore')
  return {name,limitMM,peakMM:round(peakMM),errorMM:round(errorMM),strictPass:peakMM<=limitMM,
   samples:scan.rows.length,scrubs:scrub.length,views}
 })
 const repeats=t.rows.filter(r=>r.name==='repeat')
 return {chrome:t.chrome,resolution:[1920,1080],baselineMaxPixels:Math.max(...repeats.map(r=>r.changed)),
   baselineMaxChannel:Math.max(...repeats.map(r=>r.peak)),candidates}
}

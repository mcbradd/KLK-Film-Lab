export async function run(){
 const d=await (await fetch(new URL('./result.json',import.meta.url))).json()
 if(d.errors.length||d.runs.length!==4)throw Error('Missing integrated passes')
 const passes=d.runs.map(({candidate,trace,views})=>{
  const intervals=trace.slice(1).map((r,i)=>r[0]-trace[i][0]).sort((a,b)=>a-b)
  const sweep=trace.slice(1).reduce((a,r,i)=>a+(r[2]-trace[i][2]+540)%360-180,0)
  if(trace.at(-1)[1]!==360||sweep<358||sweep>363||views.length!==12)throw Error('Incomplete motion sample')
  const ms=q=>Number(intervals[Math.ceil(intervals.length*q)-1].toFixed(2))
  return {candidate,sweep:+sweep.toFixed(2),median:ms(.5),p95:ms(.95),max:ms(1),stalls:intervals.filter(x=>x>1000/24).length,
    hairPixels:views[1][3],rearPixels:views[5][3],tiltedPixels:views[6][3],postFoldPixels:views[9][3],
    peakTriangles:Math.max(...trace.map(r=>r[4]))}
 })
 return {bytesSaved:d.bytes[0]-d.bytes[1],passes}
}

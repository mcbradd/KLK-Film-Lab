const round=n=>+n.toFixed(4)
export async function run(){
 const {sha,chrome,info,runs}=await(await fetch(new URL('./trace.json',import.meta.url))).json()
 const trials=runs.map(({profile,mode,rows,prime,prep,pressed},i)=>{
  const active=rows.filter(r=>r[4]!=null)
  const pull=active.filter(r=>r[3]<=2.265625)
  const end=mode==='peak'?6.2:mode==='late'?8:1
  const after=active.filter(r=>r[3]>=end)
  if(!active.length||!after.length||rows.at(-1)[3]<20||rows[0][3]>=1||rows.some((r,j)=>j&&r[3]<rows[j-1][3]))throw Error('Incomplete playback')
  const gaps=rows.slice(1).map((r,j)=>r[0]-rows[j][0])
  const rates=active.slice(1).map((r,j)=>Math.abs(r[4]-active[j][4])/(r[3]-active[j][3]))
  return {profile,mode,prime,drawMS:round(prep[0]),restoreMS:round(prep[1]),settledMS:round(prep[2]),keyToFirstMS:round(rows[0][2]-pressed),gapFrame:round(rows[gaps.indexOf(Math.max(...gaps))][3]),samples:rows.length,peakGapMS:round(Math.max(...gaps)),
   late:gaps.filter(g=>g>1000/24).length,openingSamples:pull.length,
   maxMarkerGapMM:pull.length?round(Math.max(...pull.map(r=>r[4]))):null,
   maxWristGapAfterMM:round(Math.max(...after.map(r=>r[5]))),
   peakSeparationRate:round(Math.max(...rates)),firstActive:round(active[0][3])}
 })
 return {sha,chrome,info,trials}
}

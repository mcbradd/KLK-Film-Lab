import data from './samples.mjs'

const round=x=>+x.toFixed(4)
function summarize(rows,key){
  const values=rows.map(r=>r[key])
  const visible=values.map(v=>v.area[1])
  const expanded=values.map(v=>v.area[4])
  const area=values.map(v=>v.area[0])
  const peak=Math.max(...visible)
  const visibleFrames=rows.filter(r=>r[key].area[1]>0).map(r=>r.frame)
  const mean=a=>round(a.reduce((s,n)=>s+n,0)/a.length)
  return {visibleCount:visibleFrames.length,visibleFrames,
    maxAreaPx2:Math.max(...area),meanVisiblePx2:mean(visible),peakVisiblePx2:peak,
    peakFrame:rows[visible.indexOf(peak)].frame,meanNewCoveragePx2:mean(expanded),
    peakNewCoveragePx2:Math.max(...expanded),maxHousingWidthPx:Math.max(...values.flatMap(v=>v.footprint.map(p=>p[0]))),
    maxHousingHeightPx:Math.max(...values.flatMap(v=>v.footprint.map(p=>p[1]))),
    meanVisibleEnamelPx2:mean(values.map(v=>v.area[2])),meanVisibleRailPx2:mean(values.map(v=>v.area[3]))}
}
export function run(){
  const {rows,...meta}=data
  if(rows.length!==146||meta.maxTransform>1e-6||meta.maxSkinCheck>1e-9||
    rows.some((r,i)=>i&&r.frame<=rows[i-1].frame))throw Error('Invalid frames')
  const views=Object.fromEntries(['front','rear','near'].map(key=>[key,summarize(rows,key)]))
  return {...meta,poses:rows.length,views}
}

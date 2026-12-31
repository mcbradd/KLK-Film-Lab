const round=x=>Number(x.toFixed(3))
export async function run(){
 const rows=await (await fetch(new URL('./metrics.json',import.meta.url))).json()
 if(rows.length!==32)throw Error('Incomplete orbit')
 const views=rows.map(r=>({...r,meanLuma:round(r.meanLuma),centerLuma:round(r.centerLuma)}))
 const frames=[298,310,312,319].map(frame=>{
   const group=views.filter(r=>r.frame===frame)
   const behind=group.find(r=>r.yaw===180)
   return {frame,directedChanged:group[0].changed,rearGT10:behind.gt10,rearCenterLuma:behind.centerLuma,
    rearNewClip:behind.newClip,peakNewClip:Math.max(...group.map(r=>r.newClip)),
    peakNewWhite:Math.max(...group.map(r=>r.newWhite)),peakYaw:group.reduce((a,b)=>a.newClip>b.newClip?a:b).yaw}
 })
 const repeats=views.filter(v=>v.repeat).flatMap(v=>v.repeat)
 return {resolution:[1920,1080],repeatMaxPixels:Math.max(...repeats.map(r=>r[0])),repeatMaxLevel:Math.max(...repeats.map(r=>r[1])),frames,views}
}

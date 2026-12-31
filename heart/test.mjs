export async function run(){
 const rows=await (await fetch(new URL('./metrics.json',import.meta.url))).json()
 return {frame:310,resolution:[1920,1080],views:rows.map(r=>({
    ...r,luma:Number(r.luma.toFixed(4)),meanAbs:Number(r.meanAbs.toFixed(4)),centerLuma:Number(r.centerLuma.toFixed(4)),
    changedPct:Number((r.changed/2073600*100).toFixed(3))
 }))}
}

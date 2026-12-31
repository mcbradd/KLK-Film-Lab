export async function run(){
 const t=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
 if(t.views.length!==4)throw Error('Missing views')
 const views=t.views.map(({width,sha,runs,seeks,controls},i)=>{
  const patched=i%2===1
  if(sha!==['21614ce92d12fd81ad60258d9a6abae2632fe9782b000b40de7455d3afe9328a','ca49ddaf7055a63bdc598b4eef566fc1ef565fe45953caebf4a1c259e6ecd8cc'][+patched]||
   width!==(i<2?390:844)||runs.map(r=>r.delay).join()!=='0,90,160,320'||seeks.map(r=>r.target).join()!=='302,294,280,0,360')throw Error('Different inputs')
  const success=r=>r.playing&&r.frame>298&&r.clicks.length===1&&r.yaw===r.startYaw&&r.pause&&!r.pause.playing&&r.pause.clicks.length===2
  const safe=['cancel','outside','return'].every(k=>!controls[k].playing&&!controls[k].clicks.length)
  const alternate=['keyboard','mouse'].every(k=>controls[k].playing&&controls[k].clicks.length===1)
  return {width,patched,play:runs.filter(success).length,seek:seeks.filter(r=>r.target===r.frame&&!r.playing).length,safe,alternate,delays:runs.filter(success).map(r=>r.delay)}
 })
 return {chrome:t.chrome,views}
}

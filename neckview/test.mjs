export async function run(){
 const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 if(t.rows.length!==12||t.seam.length!==6)throw Error('Incomplete measurement')
 const seam=t.seam.map(r=>({...r,mean:Number(r.mean.toFixed(3)),p95:Number(r.p95.toFixed(3)),peak:Number(r.peak.toFixed(3))}))
 return {build:t.build,base:t.base,actor:t.actor,chrome:t.chrome,resolution:[1920,1080],frames:t.rows,seam}
}

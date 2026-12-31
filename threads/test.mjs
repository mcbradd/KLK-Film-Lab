export async function run(){
 const {frames,pixels,runs,...meta}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const changes=frames.map(([f,m,a,b],i)=>{
  if(f!==i||a<b||m>63||m<0)throw Error('Invalid pass')
  if(m&&a-b!==12072*(6-m.toString(2).replaceAll('0','').length))throw Error('Unexpected geometry count')
  return a-b
 })
 const pct=(a,p)=>a.sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]
 const max=k=>Math.max(...pixels.map(r=>r[k]))
 return {...meta,frames:frames.length,changed:changes.filter(Boolean).length,
  before:frames.reduce((n,r)=>n+r[2],0),saved:changes.reduce((a,b)=>a+b,0),peak:Math.max(...changes),
  views:pixels.length,peakPixels:max(3),peakLevel:max(4),repeatPixels:max(5),repeatLevel:max(6),
  passes:runs.map(({mode,samples})=>{
   const ms=samples.filter(([f])=>changes[f]>0).map(r=>r[2]/1e6)
   return {mode,count:ms.length,medianMS:pct(ms,.5),p95MS:pct(ms,.95)}
  })}
}

export async function run(){
  const {rows}=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  const summarize = side => {
    const closed = rows.filter(r=>r[side].openColumns===0)
    const windows=[]
    for(const {frame} of closed){
      if(!windows.length || frame-windows.at(-1)[1]>.125)windows.push([frame,frame])
      else windows.at(-1)[1]=frame
    }
    const peak=rows.reduce((a,b)=>a[side].crossings>=b[side].crossings?a:b)
    return {closed:closed.length,windows,peakCrossings:peak[side].crossings,peakFrame:peak.frame,
      open:rows[0][side],blink:rows.find(r=>r.frame===63)[side]}
  }
  return {samples:rows.length,columns:89,right:summarize('right'),left:summarize('left')}
}

export async function run() {
  const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const times=[1.015625,1.125,1.5,2,t.release,3.5,6.2,8,11]
  return {release:t.release,peak:t.firstPeak,marker:t.marker,views:t.views.length,
    variants:['authored','peak','later'].map(name=>{
      const frames=times.map(frame=>{
        const views=t.views.filter(v=>v.frame===frame)
        const sample=frame===t.firstPeak?t.exactPeak[name]:t.rows[Math.round(frame*64)].centers[name]
        return {frame,contactMM:sample.contactMM,gloveMM:sample.gapMM,nearestRightMM:sample.fingerMM,
          directed:views.find(v=>v.yaw===0).centers[name].visibleFraction,
          average:views.reduce((n,v)=>n+v.centers[name].visibleFraction,0)/views.length}
      })
      return {name,frames,maxRelativeSpeed:Math.max(...t[name].offsetSpeedMMperFrame),
        earlySpeed:Math.max(...t[name].speedMMperFrame.slice(128,256))}
    })}
}

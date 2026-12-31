export async function run() {
  const {source,runs}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const median = data => {
    const sorted=[...data].sort((a,b)=>a-b)
    return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
  }
  return {duration:source.duration,runs:runs.map(run=>{
    const phases={}
    for(const name of ['start','orbit','resume','liveSeek','gestureUnmute','gestureRetry']){
      const rows=run.rows.filter(row=>row.phase===name&&row.playing&&!row.paused&&!row.seeking)
      if(!rows.length)continue
      const offsets=rows.map(row=>1000*(row.media-row.frame/24))
      phases[name]={samples:rows.length,medianMS:median(offsets),peakMS:Math.max(...offsets.map(Math.abs)),
        repeated:rows.filter((row,i)=>i&&row.frame===rows[i-1].frame).length}
    }
    const paused=run.rows.filter(row=>row.phase==='pause')
    const seek=run.rows.filter(row=>row.phase==='pausedSeek').at(-1)
    const before=run.rows.filter(row=>row.phase==='cold').at(-1)
    return {variant:run.variant,blocked:run.blocked,trackMatch:run.audioHash===source.sha256,
      readyMS:run.readyMs,denied:run.events.filter(e=>e.status==='NotAllowedError'&&!e.gesture&&e.phase==='cold').length,
      coldSeeks:run.events.filter(e=>e.event==='seeking'&&e.phase==='cold').length,
      ...(run.blocked?{blockedFrames:before.frame,gestureRecovered:!run.rows.at(-1).paused,firstGesture:!!phases.gestureRetry}:
      {pauseStable:paused.every(r=>r.frame===paused[0].frame&&r.media===paused[0].media&&r.paused),
        pausedSeekFrame:seek.frame,pausedSeekMedia:seek.media,orbitDegrees:run.rows.filter(row=>row.phase==='orbit').at(-1).yaw}),
      phases}
  })}
}

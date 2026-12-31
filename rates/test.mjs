export async function run() {
  const {source,runs}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const median=values=>{
    const sorted=[...values].sort((a,b)=>a-b)
    return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
  }
  return {runs:runs.filter(run=>!run.blocked).map(run=>{
    const blocked=runs.find(row=>row.blocked&&row.variant===run.variant)
    const rates=['.25','.5','1','1.5','2'].map(speed=>{
      const rows=run.rows.filter(row=>row[0].startsWith(speed+'-'))
      const end=rows.filter(row=>row[0].endsWith('-end')).at(-1)
      const active=rows.filter(row=>row[6]&&!row[7]&&!row[8]&&!row[0].endsWith('-end'))
      const offsets=active.map(row=>1000*(row[5]-row[2]/24))
      const pace=[]
      for(let i=1;i<active.length;i++){
        const a=active[i-1],b=active[i],dt=b[1]-a[1]
        if(dt>0&&dt<50&&a[0]===b[0]&&b[2]>=a[2])pace.push(Math.abs((b[2]-a[2])*1000/(24*dt*Number(speed))-1)*100)
      }
      pace.sort((a,b)=>a-b)
      return {rate:Number(speed),matched:active.every(row=>row[3]===Number(speed)&&row[4]===Number(speed)),
        medianMS:median(offsets),peakMS:Math.max(...offsets.map(Math.abs)),pace95:pace[Math.floor(pace.length*.95)],
        rollback:active.some(row=>row[0].endsWith('-rollback')&&row[2]<100),
        stopped:end[2]===360&&!end[6]&&end[7],
        endPlays:run.events.filter(e=>e[0]===speed+'-end'&&e[1]==='play').length,
        replay:active.some(row=>row[0].endsWith('-replay')&&row[2]<5)}
    })
    return {variant:run.variant,trackMatch:run.audioHash===source.sha256&&blocked.audioHash===source.sha256,
      denied:blocked.events.filter(e=>e[2]==='NotAllowedError').length,
      resumed:blocked.rows.at(-1)[6]&&!blocked.rows.at(-1)[7]&&!blocked.rows.at(-1)[9],rates}
  })}
}

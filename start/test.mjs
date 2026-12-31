const ms=n=>Number(n.toFixed(2))
export async function run(){
  const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const trials=data.runs.map((run,i)=>{
    const t=run.trace
    const [key,handled,trusted,ready]=t.keys[0]
    const rows=t.rows
    const zero=run.images.find(row=>row[1]<0.1)
    const motion=run.images.find(row=>row[0]>zero[0]&&row[1]>1)
    const gaps=rows.slice(1).map((r,i)=>({from:ms(rows[i][4]),to:ms(r[4]),duration:ms(r[0]-rows[i][0])}))
    const late=gaps.filter(g=>g.duration>1000/24)
    const poses=rows.map(r=>r[4])
    const skipped=Array.from({length:360},(_,i)=>i).filter(i=>!poses.some(p=>Math.floor(p)===i))
    if(!trusted||ready||poses[0]>=1||poses.at(-1)!==360||gaps.some(g=>g.to<g.from))throw Error('Invalid playback')
    return {
      pair:Math.floor(i/2)+1, mode:run.mode, queueMS:ms(handled-key), readyMS:ms(t.ready),
      prepMS:ms(t.start-t.ready), fenceMS:ms(t.fence-t.prep), firstPlayMS:ms(rows[0][2]-key),
      firstFrame:ms(poses[0]), endFrame:poses.at(-1), zeroMS:zero[0], firstMotionMS:motion[0],
      openingPeakMS:Math.max(...gaps.filter(g=>g.from<20).map(g=>g.duration)),
      peakGapMS:Math.max(...gaps.map(g=>g.duration)), lateCount:late.length, late, skipped, callbacks:rows.length
    }
  })
  const pairs=[1,2,3].map(pair=>{
    const short=trials.find(t=>t.pair===pair&&t.mode==='prime')
    const full=trials.find(t=>t.pair===pair&&t.mode==='full')
    return {pair,prepSavedMS:ms(full.prepMS-short.prepMS),motionSavedMS:ms(full.firstMotionMS-short.firstMotionMS),
      shortLate:short.lateCount,fullLate:full.lateCount}
  })
  return {build:data.sha,chrome:data.chrome,resolution:[1920,1080],trials,pairs}
}

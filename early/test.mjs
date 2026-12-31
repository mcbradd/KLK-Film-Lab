const ms=n=>Number(n.toFixed(2))
export async function run(){
  const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const trials=data.runs.map(run=>{
    const t=run.trace
    const [key,handled,trusted,ready]=t.keys[0]
    const rows=t.rows
    const zero=run.images.find(row=>row[1]<0.1)
    const motion=run.images.find(row=>row[0]>zero[0]&&row[1]>1)
    const gaps=rows.slice(1).map((r,i)=>ms(r[0]-rows[i][0]))
    const poses=rows.map(r=>r[4])
    if(!trusted||ready!==(run.mode==='ready')||poses.some((v,i)=>v!==rows[i][3]))throw Error('Unexpected trace')
    const skipped=poses.length?Array.from({length:Math.min(32,Math.floor(poses.at(-1))+1)},(_,i)=>i).filter(i=>!poses.some(p=>Math.floor(p)===i)):[]
    return {
      mode:run.mode, trusted, readyAtInput:ready, playing:run.playing,
      queueMS:ms(handled-key), readyMS:ms(t.ready), readyAfterKeyMS:ms(t.ready-key),
      prepMS:t.start?ms(t.start-t.ready):0, firstPlayMS:rows.length?ms(rows[0][2]-key):null,
      firstFrame:poses.length?ms(poses[0]):null, secondFrame:poses.length>1?ms(poses[1]):null,
      zeroMS:zero[0], firstMotionMS:motion?.[0]??null, firstMotionError:motion?.[1]??null,
      skipped, peakGapMS:gaps.length?Math.max(...gaps):null, callbacks:rows.length
    }
  })
  return {build:data.sha,chrome:data.chrome,resolution:[1920,1080],trials}
}

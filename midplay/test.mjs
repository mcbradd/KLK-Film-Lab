export async function run(){
  const {build,chrome,resolution,runs}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const round=n=>+n.toFixed(2)
  const trials=runs.map(r=>{
    if(!r.trusted||r.key!==' '||r.overlay||r.playing||r.endFrame!==360||
       r.steps.join()!=='2'||r.reason!=='keydown')throw Error('Input or cancellation mismatch')
    const {drawStart,drawEnd,eventMS,handlerMS,firstSubmitMS,callbacks}=r
    if(callbacks[0][1]!==0||callbacks.some((c,i)=>i&&c[1]<callbacks[i-1][1]))
      throw Error('Playback discontinuity')
    const confirmed=drawStart<eventMS&&eventMS<drawEnd&&drawEnd<=handlerMS
    return {confirmed,drawMS:round(drawEnd-drawStart),remainingDrawMS:round(drawEnd-eventMS),
        queueMS:round(handlerMS-eventMS),handlerToSubmitMS:round(firstSubmitMS-handlerMS),
        totalMS:round(firstSubmitMS-eventMS),firstFrame:callbacks[0][1],
        peakGapMS:round(Math.max(...callbacks.slice(1).map((c,i)=>c[0]-callbacks[i][0])))}
  })
  return {build,chrome,resolution,confirmed:trials.filter(t=>t.confirmed).length,trials}
}

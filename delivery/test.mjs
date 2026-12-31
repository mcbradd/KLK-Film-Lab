export async function run(){
 const {packs,engines}=await (await fetch(new URL('./result.json',import.meta.url))).json()
 const [quick,final]=packs
 if(!final||final.method!==4||engines.length!==3)throw Error('Missing package comparison')
 return {savedBytes:final.sourceBytes-final.candidateBytes,extraSavings:quick.candidateBytes-final.candidateBytes,
  browsers:engines.map(({version,engine,runs,errors,failure})=>{
   if(failure||errors.length||runs.length!==4||runs.some(r=>r.views.length!==9))throw Error('Incomplete '+engine+' capture')
   function summary(rows){
    const v=rows.flatMap(r=>r.views)
    return {views:v.length,maxDelta:Math.max(...v.map(x=>x.delta[0])),
     peakChangedPixels:Math.max(...v.map(x=>x.delta[1])),
     peakPixelsOverEight:Math.max(...v.map(x=>x.delta[2])),
     peakReturnPixels:Math.max(...v.filter(x=>x.returnDelta).map(x=>x.returnDelta[1])),
     loadMs:rows.map(r=>r.loadMs)}
   }
   return {engine,version,candidate:summary(runs.filter(r=>r.candidate)),repeat:summary(runs.slice(3))}
  })}
}

export async function run(){
 const load=async n=>(await fetch(new URL(n,import.meta.url))).json()
 const t=await load('trace.json'),pixels=await load('pixels.json')
 const peak=(list,k)=>Math.max(...list.map(r=>r[k]))
 const modes=['original','head','nearest'].map(id=>({
   id,seamMM:peak(t[id],'seamMM'),edgeChangeMM:peak(t[id],'edgeChangeMM'),unaffectedMM:peak(t[id],'unaffectedMM')
 }))
 return {jointCounts:t.counts,affected:t.affected,coincident:t.coincident,cases:t.cases.length,modes,
   reopened:JSON.stringify(t.nearest)===JSON.stringify(t.reopened),joints:t.roundtrip.joints,
   maxExportMM:Math.max(...t.roundtrip.maxPoseMM),weights:t.roundtrip.maxWeightError,
   samplersMatch:pixels.samplersMatch,pixelDelta:peak(pixels.textures,'maxDelta')}
}

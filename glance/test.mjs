export async function run(){
 const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const frames=t.rows.map(r=>({frame:r.frame,view:r.view,changed:r.delta.changed,gt10:r.delta.gt10,
    peak:r.delta.peak,bbox:r.delta.bbox,repeatMax:Math.max(r.baseRepeat.gt10,r.candidateRepeat.gt10)}))
 if(frames.length!==18)throw Error('Incomplete comparison')
 return {build:t.build,actor:t.actor,chrome:t.chrome,resolution:[1920,1080],frames}
}

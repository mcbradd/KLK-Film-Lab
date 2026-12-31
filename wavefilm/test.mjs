export async function run(){
 const data=await (await fetch(new URL('./metrics.json',import.meta.url))).json()
 const views=data.filter(r=>r.mode!=='base').map(r=>{
   if(r.overActor+r.outside!==r.gt10)throw Error('Invalid overlap')
   return {...r,actorMAE:Number(r.actorMAE.toFixed(4)),mean:Number(r.mean.toFixed(4)),
    overlapPct:Number((r.overActor/r.gt10*100).toFixed(2))}
 })
 return {frame:310,resolution:[1920,1080],views}
}

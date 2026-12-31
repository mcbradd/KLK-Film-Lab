export async function run(){
 const read=async file=>(await fetch(new URL(file,import.meta.url))).json()
 const data=await read('./metrics.json')
 const gpu=await read('./timing.json')
 const views=data.map(r=>{
   const samples=gpu.find(a=>a[0]===r.view&&a[1]===r.mode)[2].filter(v=>v!==null).sort((a,b)=>a-b)
   const middle=samples.length/2
   if(r.overActor+r.outside!==r.gt10||r.mode==='guard'&&r.actorMax!==0)throw Error('Silhouette mismatch')
   return {...r,actorMAE:Number(r.actorMAE.toFixed(4)),mean:Number(r.mean.toFixed(4)),
    gpuMedianMS:Number(((samples[Math.floor(middle)]+samples[Math.ceil(middle)-1])/2).toFixed(4)),gpuSamples:samples.length}
 })
 return {frame:310,resolution:[1920,1080],views}
}

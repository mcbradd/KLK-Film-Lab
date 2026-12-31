export async function run(){
 const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const shadow=await (await fetch(new URL('./shadow.json',import.meta.url))).json()
 const frames=data.rows
 if(frames.length!==20)throw Error('Incomplete frame grid')
 if(frames.some(r=>r.below800>r.gt10))throw Error('Invalid pixel count')
 const repeats=frames.filter(r=>r.repeat).flatMap(r=>r.repeat)
 return {build:data.build,actor:data.actor,chrome:data.chrome,resolution:[1920,1080],
   shadow,repeatMax:Math.max(...repeats.map(r=>r[1])),frames}
}

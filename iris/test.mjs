export async function run(){
 const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const frames=t.rows.map(r=>({frame:r.frame,view:r.view,
   pupil:r.masks.pupil.count,iris:r.masks.iris.count,outer:r.masks.outer.count,insert:r.masks.insert.count,
   sourceRGB:r.masks.iris.sourceRGB,maskedRGB:r.masks.iris.maskedRGB,repeat:r.repeat}))
 if(frames.length!==30)throw Error('Incomplete capture grid')
 return {build:t.build,chrome:t.chrome,resolution:[1920,1080],frames}
}

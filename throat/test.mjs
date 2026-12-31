export async function run(){
 const rows=await (await fetch(new URL('./seam.json',import.meta.url))).json()
 if(rows.length!==24)throw Error('Incomplete controls')
 const trials=rows.map(r=>({model:r.model,control:r.control,upper:r.upper[1],lower:r.lower[1],upperPeak:r.upper[2],lowerPeak:r.lower[2]}))
 return {frame:285,resolution:[1920,1080],trials}
}

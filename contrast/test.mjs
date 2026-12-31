export async function run(){
  const {build,chrome,rows,errors}=await (await fetch(new URL('./result.json',import.meta.url))).json()
  if(errors.length||rows.length!==24)throw Error('Incomplete contrast capture')
  const percent=side=>100*side.weak/side.samples
  const views=rows.map(({frame,yaw,off,on})=>{
    if(!off.samples||off.samples!==on.samples)throw Error('Unmatched contour samples')
    return {frame,yaw,offPercent:+percent(off).toFixed(1),onPercent:+percent(on).toFixed(1)}
  })
  return {build,chrome,improved:views.filter(v=>v.onPercent<v.offPercent).length,
    weakest:views.reduce((a,b)=>a.onPercent>b.onPercent?a:b),views}
}

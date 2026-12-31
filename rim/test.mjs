export async function run(){
  const {build,chrome,rows,errors,controlDifference}=await (await fetch(new URL('./result.json',import.meta.url))).json()
  if(errors.length||rows.length!==18)throw Error('Incomplete wing comparison')
  function percentages({samples,original,rim}){
    if(!samples||original>samples||rim>samples)throw Error('Invalid contour counts')
    return {original:+(100*original/samples).toFixed(1),rim:+(100*rim/samples).toFixed(1)}
  }
  const views=rows.map(({frame,yaw,wing,all})=>({
    frame,yaw,wingWeakPercent:percentages(wing),figureWeakPercent:percentages(all)
  }))
  return {build,chrome,controlDifference,
    improved:rows.filter(r=>r.wing.rim<r.wing.original).length,
    worse:rows.filter(r=>r.wing.rim>r.wing.original).length,
    maxOutsidePixels:Math.max(...rows.map(r=>r.outside)),
    maxRepeatDifference:Math.max(...rows.map(r=>r.restored)),views}
}

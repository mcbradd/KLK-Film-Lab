export async function run(){
  const read=async name=>(await fetch(new URL(name+'.json',import.meta.url))).json()
  const [main,blade,offset]=await Promise.all([read('result'),read('blade'),read('offset')])
  if(main.rows.length!==92 || blade.rows.length!==39 || main.build!==blade.build ||
    [...main.rows,...blade.rows].some(r=>r.restorePeak>=8))throw Error('Incomplete capture')
  function summarize(mode){
    const rows=main.rows.filter(r=>r.mode===mode)
    const peak=(region,key)=>Math.max(...rows.filter(r=>r[region].pixels).map(r=>100*r[region][key]/r[region].pixels))
    return {views:rows.length,eyeChangedViews:rows.filter(r=>r.eye.changed).length,
      strongEyeViews:rows.filter(r=>r.eye.strong).length,maxEyeChangedPct:peak('eye','changed'),
      maxEyeStrongPct:peak('eye','strong'),maxFaceChangedPct:peak('face','changed'),
      maxEyeContrastDropPct:Math.max(...rows.filter(r=>r.eye.before).map(r=>100*(1-r.eye.after/r.eye.before)))}
  }
  const covered=blade.rows.filter(r=>r.bladeHidden>r.eye.pixels)
  if(offset.build!==main.build || offset.rows.length!==386)throw Error('Incomplete offset trace')
  function angle(yaw){
    const trace=offset.rows.filter(r=>r[1]===yaw)
    if(trace.length!==193 || trace.some((r,i)=>r[0]!==26+i/16 || r[2]!==0))
      throw Error('Incomplete angle samples')
    return {samples:trace.length,blocked:trace.filter(r=>r[3]===0).length,
      minEyePixels:Math.min(...trace.map(r=>r[3])),minFacePixels:Math.min(...trace.map(r=>r[4]))}
  }
  const [frame,yaw,,eyePixels,facePixels]=offset.counterexample
  return {shot:summarize('shot'),portrait:summarize('portrait'),
    offset:{center:angle(0),yaw30:angle(30),counterexample:{frame,yaw,eyePixels,facePixels}},
    blade:{views:blade.rows.length,blocked:covered.filter(r=>!r.eye.pixels).length,
      partial:covered.filter(r=>r.eye.pixels).length}}
}

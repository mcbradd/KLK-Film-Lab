import raw from './samples.mjs'
export async function run(){
 const motion=await fetch(new URL('./motion.json',import.meta.url)).then(r=>r.json())
 const {sha,chrome,views}=raw
 const summary=views.map(v=>{
  const check=key=>{
   const c=v[key].camera,d=v.directed.camera
   return Math.max(...['position','target','quaternion'].flatMap(k=>c[k].map((a,i)=>Math.abs(a-d[k][i]))))
  }
  const capture=v.events.filter(e=>e[0]==='gotpointercapture').length
  const release=v.events.filter(e=>e[0]==='lostpointercapture').length
  const [a,b,c,d]=v.audio.map(items=>items.find(x=>x.tag==='AUDIO'))
  const validTouch=v.events.every(e=>e[3]&&e[2]==='touch')
  const unchanged=v.controls.every(([_,before,after,f,g])=>before===after&&f===g)
  return {size:v.size,seek:v.sought.frame,resetYaw:v.reset.yaw,resetError:check('reset'),firstPlay:v.firstTap.playing,pause:!v.frozen.playing,held:v.cancel.frame===298&&v.pinch.frame===298,zoom:v.pinch.zoom,capture,release,validTouch,unchanged,audioAdvance:b.time-a.time,audioHold:d.time-c.time,keyboard:v.keyboard.playing&&!v.keyboardStop.playing,offset:v.offset.yaw===v.resumed.yaw&&v.offset.pitch===v.resumed.pitch}
 })
 if(summary.some(v=>v.resetError!==0||v.resetYaw!==0||v.seek!==302||!v.firstPlay||!v.pause||v.audioAdvance<=0||!v.held||v.capture!==v.release||!v.unchanged||!v.offset||!v.keyboard||v.audioHold!==0))throw Error('Gesture mismatch')
 if(motion.chrome!==chrome||motion.runs.length!==2)throw Error('Wrong recording')
 const playback=motion.runs.map(({build,rows,prep},i)=>{
  if(build!==sha||rows[0][3]>=1||rows.at(-1)[3]!==360||rows.some(r=>Boolean(r[7])!==Boolean(i)))throw Error('Incomplete run')
  const gaps=rows.slice(1).map((v,j)=>v[0]-rows[j][0]).sort((a,b)=>a-b)
  return {view:i?'orbit':'directed',callbacks:rows.length,preparationMS:+prep.total.toFixed(2),p95:+gaps[Math.ceil(.95*gaps.length)-1].toFixed(2),peak:+gaps.at(-1).toFixed(2),late:gaps.filter(v=>v>1000/24).length}
 })
 return {sha,chrome,summary,views,playback,renderer:motion.info.renderer}
}

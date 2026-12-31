import raw from './samples.mjs'
export function run(){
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
  return {size:v.size,seek:v.sought.frame,resetYaw:v.reset.yaw,resetError:check('reset'),retryResetError:v.retryReset?check('retryReset'):null,firstPlay:v.firstTap.playing,pause:!v.frozen.playing,held:v.cancel.frame===298&&v.pinch.frame===298,zoom:v.pinch.zoom,capture,release,validTouch,unchanged,audioAdvance:b.time-a.time,audioHold:d.time-c.time,keyboard:v.keyboard.playing&&!v.keyboardStop.playing,offset:v.offset.yaw===v.resumed.yaw&&v.offset.pitch===v.resumed.pitch}
 })
 if(summary.some(v=>!v.held||v.capture!==v.release||!v.unchanged||!v.offset||!v.keyboard||v.audioHold!==0))throw Error('Gesture mismatch')
 return {sha,chrome,summary,views}
}

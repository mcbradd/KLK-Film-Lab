import data from './samples.mjs'
export function run(){
 const {sha,chrome,views}=data
 const checks=views.map(v=>{
   const states=['held','wrap1','wrap2','pinch','lift','one','cancel','recovered']
   const captured=v.events.filter(e=>e[0]==='gotpointercapture').length
   const released=v.events.filter(e=>e[0]==='lostpointercapture').length
   const maxCameraDelta=Math.max(...['position','quaternion','target'].flatMap(k=>v.reset.camera[k].map((a,i)=>Math.abs(a-v.directed.camera[k][i]))))
   const held=states.every(k=>v[k].frame===298&&!v[k].playing)
   const wrap=v.wrap1.yaw>270&&v.wrap2.yaw<90
   const trusted=v.events.every(e=>e[2]==='touch'&&e[3])
   const cancel=v.events.filter(e=>e[0]==='pointercancel').length
   const offset=v.offset.yaw===v.resumed.yaw&&v.offset.pitch===v.resumed.pitch&&v.offset.zoom===v.resumed.zoom
   return {size:v.size,retry:v.retry,firstTapPlaying:v.firstTap.playing,held,wrap,trusted,captured,released,cancel,offset,maxCameraDelta,seekFrame:v.sought.frame,resetFrame:v.reset.frame,zoom:v.pinch.zoom,oneFingerYaw:v.one.yaw,recoveredYaw:v.recovered.yaw}
 })
 if(views.length!==2||checks.some(c=>!c.held||!c.trusted||c.captured!==c.released||!c.wrap||!c.offset||c.maxCameraDelta!==0||c.seekFrame!==302||c.resetFrame!==302))throw Error('Gesture state')
 return {sha,chrome,checks,views}
}

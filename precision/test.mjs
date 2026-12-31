import './scrub.js'
const {begin,move,release,gains}=globalThis.Precision
const round=v=>Number(v.toFixed(4))
export async function run(){
 const browser=await (await fetch(new URL('./browser.json',import.meta.url))).json()
 const trials=Object.keys(gains).map(mode=>{
   const captured=browser.runs.find(r=>r.mode===mode)
   let s=begin(mode,150,0)
   const path=[[150,60],[174,60],[162,60],[174,60],[174,0]]
   const values=path.map(([x,y])=>{
     s=move(s,x,y)
     return round(s.position)
   })
   const releaseFrame=release(s)
   const reachable=new Set()
   for(let f=0;f<=360;f++){
     let p=begin(mode,0,0)
     p=move(p,f/360*300,0)
     reachable.add(release(p))
   }
   let sweep=begin(mode,0,0)
   const fine=new Set([0])
   for(let x=1;x<=300;x++){
     sweep=move(sweep,x,60)
     fine.add(release(sweep))
   }
   const reversed=move(move(begin(mode,150,0),174,60),150,60)
   const returnJump=round(values.at(-1)-values.at(-2))
   if(reachable.size!==361||returnJump!==0||Math.abs(reversed.position-180)>1e-8||
      releaseFrame!==Math.round(values.at(-1)))throw Error('Scrub invariant failed')
   const touchFrames=captured.events.map(r=>r[2])
   if(!captured.events.every(r=>r[1])||touchFrames.at(-1)!==releaseFrame||
       touchFrames.at(-3)!==touchFrames.at(-4)||captured.visited!==361||
       captured.integerSweep!==301||captured.integerFine!==(mode==='direct'?301:361))throw Error('Browser trace mismatch')
   return {mode,touchFrames,fractionalTouch:captured.visited,integerSweep:captured.integerSweep,
     integerWithFine:captured.integerFine,integerMissing:captured.integerMissing.length,gain60:gains[mode](60),framesPerPixel:round(1.2*gains[mode](60)),values,
     returnJump,releaseFrame,reachable:reachable.size,fineSweepCount:fine.size,
     fineSweepEnd:release(sweep),reversedFrame:release(reversed)}
 })
 return {chrome:browser.chrome,railPX:300,frameCount:361,offsetPX:60,trials}
}

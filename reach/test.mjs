import {pose,distance,end,length,x} from './arm.mjs'
const check=(ok,label)=>{if(!ok)throw new Error(label)}
const near=(a,b)=>check(Math.abs(a-b)<1e-8,'mismatch '+a+' vs '+b)
const round=v=>Number(v.toFixed(3))
const sequence=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
function stats(poses,id){
  const p=poses.map(row=>row[id])
  const peak=fn=>round(Math.max(...sequence(p.length-2,i=>Math.abs(fn(p[i])-2*fn(p[i+1])+fn(p[i+2])))))
  return {
    minFlexDeg:round(Math.min(...p.map(row=>row.degrees))),
    peakFlexDelta2Deg:peak(row=>row.degrees),
    peakFrontDelta2MM:peak(row=>row.elbow[1]),
    peakSideWristMissMM:round(Math.max(...poses.map(row=>distance(row.locked.wrist,row[id].wrist))))
  }
}
export function run(){
  const trials=[0,50,100].map(guess=>{
    const poses=sequence(end+1,i=>pose(i,guess))
    for(const [i,p] of poses.entries()){
      for(const {elbow:e,wrist:w,degrees} of [p.locked,p.free]){
        near(distance([0,0,0],e),length)
        near(distance(e,w),length)
        near(w[0],x)
        near(w[1],0)
        check(e[1]>0&&w[2]<0,'branch')
        // Rebuild the wrist by turning a copy of the first rod toward
        // the lower half-plane through the measured flex angle.
        const angle=degrees*Math.PI/180
        const r=Math.hypot(e[0],e[2])
        const along=r*Math.cos(angle)+e[1]*Math.sin(angle)
        const down=e[1]*Math.cos(angle)-r*Math.sin(angle)
        near(distance(w,[e[0]*(1+along/r),e[1]+down,e[2]*(1+along/r)]),0)
      }
      if(Math.abs(i-24)>=6||!guess){
        near(distance(p.free.elbow,p.locked.elbow),0)
        near(p.miss,0)
      }
      near(distance(p.locked.wrist,p.free.wrist),p.miss)
      if(p.miss>0)check(Math.abs(p.panelY)+22<87&&22<74,'shutter')
      const k=(i*19+11)%(end+1)
      check(JSON.stringify(pose(k,guess))===JSON.stringify(poses[k]),'scrub')
    }
    const trace=poses.map(p=>[p.locked.degrees,p.free.degrees,p.miss].map(round))
    return {guess,locked:stats(poses,'locked'),free:stats(poses,'free'),trace}
  })
  const [base,half,full]=trials
  check(JSON.stringify(base.free)===JSON.stringify(base.locked),'zero control')
  check(full.locked.peakFlexDelta2Deg>half.locked.peakFlexDelta2Deg,'sensitivity')
  check(half.locked.peakFlexDelta2Deg>base.locked.peakFlexDelta2Deg,'midpoint')
  const substeps=[1,.5,.25,.125].map(h=>{
    const reversal=id=>round((pose(24-h)[id].degrees-2*pose(24)[id].degrees+pose(24+h)[id].degrees)/h)
    return {frameStep:h,lockedDegPerFrame:reversal('locked'),freeDegPerFrame:reversal('free')}
  })
  return {traceColumns:['lockedFlexDeg','freeFlexDeg','missMM'],trials,substeps}
}

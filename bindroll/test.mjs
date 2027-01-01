import {pose,upper,lower,end} from './arm.mjs'
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const near=(a,b)=>check(Math.abs(a-b)<1e-8,'Mismatch: '+a+' vs '+b)
const mm=x=>Number(x.toFixed(3))
const rad=Math.PI/180

function verify(i,roll){
  const p=pose(i,roll)
  for(const rig of [p.original,p.copy,p.rebased]){
    near(rig.shoulder.length(),0)
    near(rig.elbow.distanceTo(rig.shoulder),upper)
    near(rig.wrist.distanceTo(rig.elbow),lower)
    near(rig.elbow.distanceTo(p.original.elbow),0)
  }
  near(p.rebased.gap,0)
  p.original.tipTransform.elements.forEach((v,j)=>near(v,p.rebased.tipTransform.elements[j]))
  // In the parent frame the two wrists sit on the same circle around
  // the upper arm's X axis. Rigid parent motion preserves this chord.
  const radius=lower*Math.sin(rad*p.flex)
  near(p.copy.gap,2*radius*Math.abs(Math.sin(rad*roll/2)))
  return [mm(p.copy.gap),mm(p.rebased.gap)]
}

export function run(){
  const trials=[0,30,60,90].map(roll=>{
    const trace=Array.from({length:end+1},(_,frame)=>verify(frame,roll))
    const peak=k=>Math.max(...trace.map(row=>row[k]))
    for(let j=0;j<=end;j++){
      const i=(19*j+11)%(end+1)
      const again=verify(i,roll)
      again.forEach((v,k)=>near(v,trace[i][k]))
    }
    near(trace[0][0],0)
    near(trace[end][0],0)
    near(trace[30][0],peak(0))
    return {roll,copyPeakMM:peak(0),rebasedPeakMM:peak(1),trace}
  })
  for(let i=0;i<=end*4;i++)verify(i/4,47)
  check(pose(15).original.elbow.distanceTo(pose(45).original.elbow)>100,'stationary parent')
  check(trials[0].copyPeakMM===0&&trials[2].copyPeakMM>230,'roll control')
  return {traceColumns:['copyGapMM','rebasedGapMM'],trials}
}

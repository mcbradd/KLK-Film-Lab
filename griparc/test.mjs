import {Vector3} from '../vendor/three.js'
import {pose,target,radius,length,last} from './motion.mjs'

const round=value=>Number(value.toFixed(6))
function check(value,message){
  if(!value) throw Error(message)
}
const near=(a,b)=>Math.abs(a-b)<1e-9
const point=(matrix,x,y)=>new Vector3(x,y,0).applyMatrix4(matrix)

export function run(){
  const steps=last*4
  const trials=['points','center','pivot'].map(method=>{
    let peakMiss=0,minimumDiameter=Infinity,shortestArm=Infinity
    const poses=[]
    function measure(i){
      const f=i/4,t=i/steps
      const {base,arm,grip}=pose(f,method)
      const center=point(grip,0,0), miss=center.distanceTo(target(f))
      const reach=center.distanceTo(base)
      check(center.distanceTo(point(arm,0,length))<1e-9,'Detached grip')
      check(base.distanceTo(new Vector3(50-100*t,-70,0))<1e-9,'Pivot track')
      const scale=Math.sqrt(1-3*t*(1-t)) // chord for a 120 degree turn
      check(near(reach,length*(method==='pivot'?1:scale)),'Arm length')
      const rim=Array.from({length:12},(_,k)=>{
        const a=k*Math.PI/6
        return point(grip,radius*Math.cos(a),radius*Math.sin(a))
      })
      const diameter=rim[0].distanceTo(rim[6])
      for(let k=0;k<6;k++){
        check(near(rim[k].distanceTo(rim[k+6]),2*radius*(method==='points'?scale:1)),'Rotor diameter')
      }
      for(const [x,y] of [[0,0],[radius,0],[0,radius],[-radius,-radius]]){
        const p=point(grip,x,y)
        if(method==='points'){
          const chord=point(pose(0,method).grip,x,y).lerp(point(pose(last,method).grip,x,y),t)
          check(p.distanceTo(chord)<1e-9,'Point blend')
        }else{
          const a=(60-120*t)*Math.PI/180
          const ref=method==='pivot'?target(f):target(0).lerp(target(last),t)
          ref.add(new Vector3(x*Math.cos(a)-y*Math.sin(a),y*Math.cos(a)+x*Math.sin(a),0))
          check(p.distanceTo(ref)<1e-9,'Rigid offset')
        }
      }
      if(i===0||i===steps||method==='pivot') check(miss<1e-9,'Reference mismatch')
      return {frame:f,miss,reach,diameter,matrix:grip.elements}
    }
    for(let i=0;i<=steps;i++){
      const p=measure(i)
      peakMiss=Math.max(peakMiss,p.miss)
      minimumDiameter=Math.min(minimumDiameter,p.diameter)
      shortestArm=Math.min(shortestArm,p.reach)
      poses.push(p)
    }
    // 73 is coprime to 385. Revisit every pose out of sequence, then in reverse.
    for(let i=0;i<=steps;i++) for(const j of [(73*i)%(steps+1),steps-i]){
      check(JSON.stringify(measure(j))===JSON.stringify(poses[j]),'Different repeated pose')
    }
    return {method,peakMiss:round(peakMiss),minimumDiameter:round(minimumDiameter),
      shortestArm:round(shortestArm),samples:poses.filter((_,i)=>i%48===0).map(p=>
        ({frame:p.frame,miss:round(p.miss),diameter:round(p.diameter)}))}
  })
  return {units:'mm',poses:steps+1,repeatedPoses:2*(steps+1),diametersPerPose:6,trials}
}

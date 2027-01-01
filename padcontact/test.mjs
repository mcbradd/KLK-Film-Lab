import * as T from '../vendor/three.js'
import {model,seamIndices} from './model.mjs'

const percent=d=>Number((100*d/1.08).toFixed(4))
function check(condition,message){if(!condition)throw Error(message)}

export function run(){
  const subject=model(new T.Scene())
  const trials=[]
  for(const shared of [false,true]){
    let peakUpper=0,peakLower=0,clearance=Infinity,minArea=Infinity
    let bent,open
    const forward=[]
    const v=new T.Vector3(),b=v.clone(),c=v.clone()
    for(let frame=0;frame<=120;frame++){
      const flex=Math.sin(Math.PI*frame/120)**2
      const shown=subject.update(flex,shared)
      const readings=[subject.base,subject.tip].map((mesh,side)=>{
        const {attributes:{position},index}=mesh.geometry
        mesh.updateMatrixWorld()
        for(let i=0;i<position.count;i++){
          v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
          const gap=(side?1:-1)*v.x
          check(gap>0,'Pad crossed the central plane')
          clearance=Math.min(clearance,gap)
        }
        for(let i=0;i<index.count;i+=3){
          v.fromBufferAttribute(position,index.getX(i))
          b.fromBufferAttribute(position,index.getX(i+1))
          c.fromBufferAttribute(position,index.getX(i+2))
          minArea=Math.min(minArea,b.sub(v).cross(c.sub(v)).length()/2)
        }
        return seamIndices.map(i=>new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld))
      })
      const [upper,lower]=readings[0].map((v,i)=>v.distanceTo(readings[1][i]))
      check(Math.abs(upper-shown.upper)<1e-6 && Math.abs(lower-shown.lower)<1e-6,'Marker reading mismatch')
      if(frame<=60)forward.push([upper,lower])
      else {
        const [u,l]=forward[120-frame]
        check(Math.abs(upper-u)<1e-6 && Math.abs(lower-l)<1e-6,'Cycle mismatch')
      }
      peakUpper=Math.max(upper,peakUpper)
      peakLower=Math.max(lower,peakLower)
      if(frame===0)open={upper:percent(upper),lower:percent(lower)}
      if(frame===60)bent={upper:percent(upper),lower:percent(lower)}
    }
    check(minArea>0,'Collapsed triangle')
    trials.push({method:shared?'Shared':'Tip only',open,bent,peakUpper:percent(peakUpper),peakLower:percent(peakLower),minimumPlaneClearance:percent(clearance),minimumTriangleArea:Number(minArea.toFixed(9))})
  }
  check(trials[0].open.lower===trials[1].open.lower,'Different starting poses')
  check(trials[0].bent.upper===trials[1].bent.upper,'Upper contact changed')
  check(trials[1].bent.lower<trials[0].bent.lower,'Lower gap did not narrow')
  return {samples:121,trials}
}
if(typeof process!=='undefined' && process.argv[1]?.endsWith('test.mjs')) console.log(JSON.stringify(run(),null,2))

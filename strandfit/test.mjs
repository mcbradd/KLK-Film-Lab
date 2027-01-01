import {measure} from './measure.mjs'
import {decode,mag,sub,pack,pose,methods,probes} from './strand.mjs'
function assert(ok,label){if(!ok)throw Error('Strand diagnostic: '+label)}
export async function run(){
  for(const [x,y,v] of [[0,0,[0,0,1]],[127,127,[0,0,-1]],[-127,0,[-1,0,0]],[0,127,[0,1,0]]]){
    assert(mag(sub(decode(x,y),v))<1e-12,'fold')
  }
  const result=measure(),[rounded,angular,endpoint]=result.rows
  assert(result.frames===385&&result.baseline===6473&&result.probes===288,'grid')
  for(const r of result.rows){
    assert(r.maxLength<1e-10&&r.checks===385,'length and scrub')
    assert(r.bytes*6===result.sourceBytes&&r.near+r.far===r.added,'storage and contacts')
  }
  assert(angular.added>rounded.added&&angular.maxAngle<rounded.maxAngle,'angular tradeoff')
  assert(endpoint.tipMean<angular.tipMean&&endpoint.added<angular.added&&endpoint.missed<angular.missed,'endpoint')
  assert(endpoint.maxAngle>angular.maxAngle&&endpoint.maxPixels<angular.maxPixels,'orientation tradeoff')
  const c=result.counter
  assert(c.time===8.625&&c.obstacle===48&&c.gaps[2]<0&&c.gaps[1]>0&&c.tips[2]<c.tips[1],'counterexample')
  // Independently verify the reported clearance using ternary minimization
  // along each segment instead of the projected dot product in gap().
  const probe=probes(pack('source'))[c.obstacle]
  for(const [i,method] of ['source',...methods].entries()){
    const points=pose(pack(method),c.time)
    const clearance=Math.min(...points.slice(1).map((b,j)=>{
      const a=points[j]
      const g=t=>Math.hypot(...a.map((x,k)=>x+(b[k]-x)*t-probe.center[k]))
      let lo=0,hi=1
      for(let n=0;n<55;n++){
        const u=(2*lo+hi)/3,v=(lo+2*hi)/3
        if(g(u)<g(v))hi=v
        else lo=u
      }
      return g((hi+lo)*.5)-12
    }))
    assert(Math.abs(clearance-[c.original,...c.gaps][i])<1e-6,'independent clearance')
  }
  return result
}

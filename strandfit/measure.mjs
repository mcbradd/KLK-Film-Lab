import {methods,pack,probes,gap,pose,links,steps,duration,lengths,mag,sub,dot,unit} from './strand.mjs'
const {abs,PI,sin,cos,tan,hypot,max,min}=Math
function project([x,y,z],yaw){
  const a=yaw*PI/180
  const k=500/(tan(17.5*PI/180)*(500-x*sin(a)-z*cos(a)))
  return [(x*cos(a)-z*sin(a))*k,(y+90)*k]
}
const trim=v=>Math.round(v*1e6)/1e6
export function measure(){
  const source=pack('source'), obstacles=probes(source)
  const frames=duration*steps+1
  const truth=Array.from({length:frames},(_,i)=>pose(source,i/steps))
  const ref=truth.map(p=>obstacles.map(o=>gap(p,o)))
  const baseline=ref.flat().filter(d=>d<0).length
  const rows=[]
  for(const method of methods){
    const bytes=pack(method),cache=[]
    const stats={method,bytes:bytes.byteLength,tipMean:0,tipMax:0,stepError:0,
      maxAngle:0,maxLength:0,maxPixels:0,maxDepth:0,added:0,missed:0,near:0,far:0,checks:0}
    let previous
    for(let i=0;i<frames;i++){
      const t=i/steps,r=truth[i],p=pose(bytes,t)
      cache.push(p)
      const drift=sub(p[links],r[links])
      stats.tipMean+=mag(drift)/frames
      stats.tipMax=max(stats.tipMax,mag(drift))
      if(i%steps===0){
        if(previous)stats.stepError+=mag(sub(drift,previous))/duration
        previous=drift
      }
      for(let a=0;a<360;a+=15){
        const [x,y]=project(p[links],a),[u,v]=project(r[links],a)
        stats.maxPixels=max(stats.maxPixels,hypot(x-u,y-v))
      }
      for(let j=0;j<links;j++){
        const delta=sub(p[j+1],p[j]),raw=sub(r[j+1],r[j])
        stats.maxLength=max(stats.maxLength,abs(mag(delta)-lengths[j]))
        stats.maxAngle=max(stats.maxAngle,Math.acos(min(1,max(-1,dot(unit(delta),unit(raw)))))*180/PI)
      }
      for(let j=0;j<obstacles.length;j++){
        const d=gap(p,obstacles[j]),rd=ref[i][j]
        if(rd>=0&&d<0){
          stats.added++
          if(obstacles[j].offset===.05)stats.near++
          else stats.far++
          if(-d>stats.maxDepth){
            stats.maxDepth=-d
            stats.worst={time:t,obstacle:j,original:trim(rd),decoded:trim(d)}
          }
        }
        if(rd<0&&d>=0)stats.missed++
      }
    }
    for(let i=0;i<frames;i++){
      const k=(137*i+19)%frames
      const p=pose(bytes,k/steps)
      if(!p.every((v,j)=>v.every((x,l)=>x===cache[k][j][l])))throw Error('scrub mismatch')
      stats.checks++
    }
    for(const key of ['tipMean','tipMax','stepError','maxAngle','maxPixels','maxDepth'])stats[key]=trim(stats[key])
    rows.push(stats)
  }
  // First case where endpoint control brings the tip closer but adds a middle collision.
  let counter
  const data=methods.map(pack)
  for(let i=0;i<frames&&!counter;i++){
    const ps=data.map(bytes=>pose(bytes,i/steps))
    const drifts=ps.map(p=>mag(sub(p[links],truth[i][links])))
    if(drifts[2]>=drifts[1])continue
    for(let j=0;j<obstacles.length;j++){
      const d=ps.map(p=>gap(p,obstacles[j]))
      if(ref[i][j]>.01&&d[1]>0&&d[2]<-.01){
        counter={time:i/steps,obstacle:j,original:trim(ref[i][j]),gaps:d.map(trim),tips:drifts.map(trim)}
        break
      }
    }
  }
  return {frames,angles:24,links,probes:obstacles.length,baseline,sourceBytes:source.byteLength,lengthBytes:lengths.byteLength,rows,counter}
}

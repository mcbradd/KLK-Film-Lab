import {count,radius,axisX,height,width,solve,steps,fps,peak,end,clearance} from './solve.mjs'
const round=x=>Math.round(x*1000)/1000||0
const distance=(a,b)=>Math.hypot(...a.map((v,d)=>v-b[d]))
function check(ok,name){if(!ok)throw Error(name)}

// In sleeve space every point of a linearly moving segment is a convex
// combination of these four endpoints. Find one separating plane for the
// entire interval by projecting onto a shared outward normal. A negative
// result would be inconclusive. Positive bounds certify the whole interval.
function lowerBound(a,b,c,d,y0,y1,i){
  const quad=[[a,y0],[b,y0],[c,y1],[d,y1]].map(([p,y])=>[p[0]-axisX,p[1]-y])
  const mx=quad.reduce((s,p)=>s+p[0],0)/4,my=quad.reduce((s,p)=>s+p[1],0)/4
  return Math.min(...quad.map(([x,y])=>(x*mx+y*my)/Math.hypot(mx,my)))-radius-width(i)
}

export function run(){
  const old=solve(0)
  const trials=[]
  for(let travelMM=0;travelMM<=300;travelMM+=25){
    const fresh=solve(travelMM)
    check(fresh.length===end+1,'frame count')
    let oldMin=Infinity,freshMin=Infinity,bound=Infinity,tip=0,strain=0,inside=0,z=0
    for(let f=0;f<=end;f++){
      const y=height(f,travelMM),p=fresh[f],q=old[f]
      check(p.length===count+1&&p.flat().every(Number.isFinite),'pose')
      check(distance(p[0],old[0][0])===0,'root')
      const stale=clearance(q,y)
      if(stale<0)inside++
      oldMin=Math.min(oldMin,stale)
      freshMin=Math.min(freshMin,clearance(p,y))
      tip=Math.max(tip,distance(p[count],q[count]))
      for(let i=0;i<count;i++){
        z=Math.max(z,Math.abs(p[i][2])+width(i),Math.abs(p[i+1][2])+width(i))
        strain=Math.max(strain,Math.abs(distance(p[i],p[i+1])/distance(old[0][i],old[0][i+1])-1))
        if(!f)continue
        const prev=fresh[f-1]
        bound=Math.min(bound,lowerBound(prev[i],prev[i+1],p[i],p[i+1],height(f-1,travelMM),y,i))
      }
    }
    check(bound>0&&freshMin>=bound&&z<85,'continuous separation')
    check(travelMM>=75?inside>0:inside===0,'baseline contact')
    if(!travelMM||travelMM===275)check(JSON.stringify(fresh)===JSON.stringify(travelMM?solve(travelMM):old),'replay')
    trials.push({travelMM,oldOverlapMM:round(Math.max(0,-oldMin)),freshOverlapMM:round(Math.max(0,-freshMin)),
      oldOverlapFrames:inside,freshMinGapMM:round(freshMin),betweenPoseBoundMM:round(bound),
      tipShiftMM:round(tip),maxAbsLengthChangePct:round(strain*100),maxAbsDepthMM:round(z)})
  }
  return {fps,frames:end+1,segments:count,steps,peak,radius,trials}
}

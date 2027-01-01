import {clearance} from './clearance.mjs'
import {count,fps,steps,end,half,depth,width,profile,solve,gap} from './solve.mjs'
const round=x=>Math.round(x*1000)/1000||0
const dist=(a,b)=>Math.hypot(...a.map((v,d)=>v-b[d]))
function check(ok,name){if(!ok)throw Error(name)}
export function run(){
  const old=solve(0),trials=[]
  for(let liftMM=0;liftMM<=120;liftMM+=10){
    const fresh=solve(liftMM)
    let edgeRiskFrames=0,overlap=0,tip=0,clear=Infinity,strain=0,frames=0,locks=[0,0]
    for(let f=0;f<=end;f++){
      const row=profile(f,liftMM)
      let hit=false,risk=false
      for(let l=0;l<2;l++){
        const p=fresh[f][l],q=old[f][l],rest=old[0][l]
        check(p.length===count+1&&dist(p[0],rest[0])===0,'pin')
        for(const path of [p,q])check(path.every(([x,y,z],i)=>Number.isFinite(y)&&Math.abs(x)+width(i)<half&&Math.abs(z)+width(i)<depth),'extent')
        const g=gap(q,row)
        if(g<0){hit=true;locks[l]++}
        else if(clearance(q,row)<=0)risk=true
        overlap=Math.max(overlap,-g)
        check(gap(p,row)>0,'crossing')
        clear=Math.min(clear,clearance(p,row))
        tip=Math.max(tip,dist(p[count],q[count]))
        for(let i=0;i<count;i++)strain=Math.max(strain,Math.abs(dist(p[i],p[i+1])/dist(rest[i],rest[i+1])-1))
      }
      if(hit)frames++
      else if(risk)edgeRiskFrames++
    }
    check(clear>0,'fresh contact')
    if(liftMM===0||liftMM===110)check(JSON.stringify(fresh)===JSON.stringify(liftMM?solve(liftMM):old),'repeat')
    trials.push({liftMM,oldDepthMM:round(overlap),oldFrames:frames,edgeRiskFrames,perLockFrames:locks,minGapMM:round(clear),
      tipShiftMM:round(tip),maxAbsLengthChangePct:round(strain*100)})
  }
  return {fps,frames:end+1,steps,segmentsPerLock:count,trials}
}

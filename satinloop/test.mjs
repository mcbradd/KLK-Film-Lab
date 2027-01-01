import {ribbon,inspect,n,width,last,rolls,add,dot,cross,degrees} from './motion.mjs'

const round=x=>+x.toFixed(6)
function check(ok,what){if(!ok)throw Error(what)}
function trial(roll,transport){
  let worst=0,temporal=0,narrow=width,peakFrame=0,at=0,minArea=Infinity
  let previous,first
  for(let i=0;i<=last*2;i++){
    const frame=i/2
    const rows=ribbon(frame,transport,roll)
    if(!i)first=rows
    const {turn,narrow:mid,at:index}=inspect(rows)
    if(turn>worst){worst=turn;peakFrame=frame;at=index}
    narrow=Math.min(narrow,mid)
    for(let j=0;j<=n;j++){
      const r=rows[j]
      check(Math.abs(dot(r.across,r.tangent))<1e-9,'Width axis not perpendicular')
      check(Math.abs(dot(r.across,r.across)-1)<1e-9,'Width drift at a station')
      if(previous)temporal=Math.max(temporal,degrees(r.across,previous[j].across))
      if(j){
        const d=add(r.center,rows[j-1].center,-1)
        minArea=Math.min(minArea,Math.hypot(...cross(d,r.across)))
      }
    }
    if(frame===last)check(JSON.stringify(rows)===JSON.stringify(first),'Loop')
    previous=rows
  }
  check(minArea>0,'Zero advance')
  return {maxTurnDeg:round(worst),peakFrame,segment:at,minWidthPercent:round(100*narrow/width),
    maxHalfFrameDeg:round(temporal)}
}
export function run(){
  const trials=rolls.map(roll=>{
    const fixed=trial(roll,false),carried=trial(roll,true)
    check(fixed.maxTurnDeg>170 && fixed.minWidthPercent<5,'Reference flip')
    check(carried.maxTurnDeg<6 && carried.minWidthPercent>99.8,'Transport discontinuity')
    check(carried.maxHalfFrameDeg<fixed.maxHalfFrameDeg,'Temporal turn')
    return {roll,fixed,carried}
  })
  for(const frame of [0,48,72,47.5,96,21.5,48]){
    const a=ribbon(frame,false),b=ribbon(frame,true),fine=ribbon(frame,true,90,n*3)
    check(JSON.stringify(a[0])===JSON.stringify(b[0]),'Root mismatch')
    for(let j=0;j<=n;j++){
      check(JSON.stringify(a[j].center)===JSON.stringify(b[j].center),'Guide mismatch')
      check(degrees(b[j].across,fine[3*j].across)<.25,'Resampling discrepancy')
    }
  }
  return {stations:n+1,poses:last*2+1,trials}
}

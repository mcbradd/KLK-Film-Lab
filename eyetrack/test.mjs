import samples from './samples.mjs'
export function run(){
 const {counts,sourceKeys,byteChange,rows,replays}=samples
 if(rows.length!==2881||rows.some((r,i)=>r[0]!==i/8||r.length!==9||!r.every(Number.isFinite)))throw Error('Invalid motion samples')
 const peak=(i,data=rows)=>{
  const best=data.reduce((p,r)=>r[i]>p[i]?r:p)
  return {frame:best[0],mm:best[i]}
 }
 const whole=rows.filter(r=>Number.isInteger(r[0]))
 if(replays.length!==4||replays.some(([n,a,b])=>n!==903||a[1]>n||b[1]>n))throw Error('Unexpected replay schedule')
 return {replays,samples:rows.length,counts,sourceKeys,byteChange,
  original:peak(1),cubic:peak(2),difference:peak(3),linearReplay:peak(4),wholeDifference:peak(3,whole),
  originalStep:peak(5),cubicStep:peak(6),originalSpacing:peak(7),cubicSpacing:peak(8),
  changeAbove01:rows.filter(r=>r[3]>.1).length}
}

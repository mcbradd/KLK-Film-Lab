const rnd=n=>+n.toFixed(3)
const distance=(a,b)=>Math.abs((a-b+540)%360-180)
export async function run(){
 const read=async n=>(await fetch(new URL('./'+n+'.json',import.meta.url))).json()
 const [t,m]=await Promise.all(['trace','motion'].map(read))
 if(t.sha!==m.sha||t.chrome!==m.chrome||t.views.length!==14||m.runs.length!==2)throw Error('Incomplete capture')
 const views=t.views.map(({size,touch,target,held,selected:s,resumed:r,frozen:f})=>{
  if(held.length!==5||[...held,s,r,f].some(v=>v.playing||!v.fit)||r.frame-target<2)throw Error('Playback state')
  const drift=Math.max(...[...held,s].map(v=>Math.abs(v.frame-target)),Math.abs(f.frame-r.frame))
  const error=Math.max(...[r,f].flatMap(v=>[distance(v.yaw,s.yaw),Math.abs(v.pitch-s.pitch),Math.abs(v.zoom-s.zoom)]))
  return {size:size.join('×'),touch,target,drift,error,sweep:rnd(Math.max(...held.map((v,i)=>distance(v.yaw,i*90)))),advance:rnd(r.frame-target)}
 })
 const runs=m.runs.map(({build,rows},i)=>{
  if(build!==m.sha||rows[0][3]>=1||rows.at(-1)[3]!==360||rows.some(r=>Boolean(r[7])!==Boolean(i)))throw Error('Wrong run')
  const gaps=rows.slice(1).map((r,j)=>r[0]-rows[j][0]).sort((a,b)=>a-b)
  return {view:i?'orbit':'directed',callbacks:rows.length,p95:rnd(gaps[Math.ceil(.95*gaps.length)-1]),peak:rnd(gaps.at(-1)),late:gaps.filter(g=>g>1000/24).length}
 })
 return {chrome:m.chrome,renderer:m.info.renderer,views,runs,drift:Math.max(...views.map(v=>v.drift)),error:Math.max(...views.map(v=>v.error)),sweep:Math.max(...views.map(v=>v.sweep))}
}

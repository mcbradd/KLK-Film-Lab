const median=a=>{
 const v=a.slice().sort((x,y)=>x-y),i=Math.floor(v.length/2)
 return (v[i]+v[v.length-1-i])/2
}
export async function run(){
 const {rows,sha,chrome,size}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const cuts=[101,298].map(cut=>{
  const cases=rows.filter(r=>r.cut===cut)
  const orbit=cases.filter(r=>r.fit)
  if(cases.length!==19||new Set(orbit.map(r=>[r.yaw,r.pitch].join())).size!==18||
     cases.some(r=>r.frames.length!==25||r.frames.some((a,i)=>a.f!==cut-6+i/2||(!i||i===24)&&a.footprint.some(v=>v))))throw Error('Invalid sweep')
  const modes=['Original','Linear','Eased','Slow'].map((name,i)=>{
   const score=r=>{
    const frames=r.frames.slice(1),deltas=frames.map(a=>a.residual[i])
    return {cutPixels:frames[11].motion[i],peak:Math.max(...deltas),sum:deltas.reduce((a,b)=>a+b,0),
      peakFrame:frames[deltas.indexOf(Math.max(...deltas))].f,area:frames[11].footprint[i]}
   }
   const a=orbit.map(score)
   return {name,directed:score(cases.find(r=>!r.fit)),medianCut:median(a.map(r=>r.cutPixels)),
    medianPeak:median(a.map(r=>r.peak)),medianSum:median(a.map(r=>r.sum)),worstPeak:Math.max(...a.map(r=>r.peak)),peakFrames:a.map(r=>r.peakFrame)}
  })
  return {cut,modes}
 })
 return {sha,chrome,size,cuts}
}

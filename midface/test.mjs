export async function run(){
  const data=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  if(!data.shared||data.rows.length!==3)throw new Error('Shared head comparison incomplete')
  const rows=data.rows.map(r=>{
    const errorPct=r.projected.map(([x,y],i)=>100*Math.hypot(x-r.reference[i][0],y-r.reference[i][1]))
    if(errorPct.some((x,i)=>Math.abs(x-100*r.error[i])>1e-9))throw new Error('Landmark mismatch')
    return {look:r.look,frame:r.frame,errorPct,range90Pct:r.range90.map(a=>a.map(x=>100*x)),
      chinHorizontalPct:100*(r.projected[2][0]-r.reference[2][0])}
  })
  return {shared:data.shared,anglesDeg:data.angles,landmarks:['nose','lip','chin'],rows}
}

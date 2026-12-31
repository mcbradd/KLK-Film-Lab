export async function run(){
  const t=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  if(t.ids.length!==10||t.frames!==1441||t.after.opposed!==0)throw new Error('Invalid comparison')
  return {shell:t.shell,frames:t.frames,records:t.ids.length,before:t.before,after:t.after,
    meanReductionPct:100*(1-t.after.meanError/t.before.meanError),projection:t.projection,triangles:t.triangles}
}

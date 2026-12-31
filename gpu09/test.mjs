async function summarize(file) {
  const runs=await (await fetch(new URL(file,import.meta.url))).json()
  const stats=values=>{
    if(!values.length)return {n:0}
    const sorted=[...values].sort((a,b)=>a-b)
    const n=sorted.length
    return {n,median:(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2,
      p95:sorted[Math.ceil(.95*n)-1],maximum:sorted[n-1]}
  }
  return runs.map(run=>({
    name:run.name,sha256:run.sha256,renderer:run.renderer,chrome:run.chrome,
    groups:run.groups.map((group,index)=>{
      const rows=group.rows
      const valid=rows.filter(r=>r.status==='valid')
      const paired=[]
      for(let i=0;i<rows.length;i+=4){
        const block=rows.slice(i,i+4)
        if(block.length===4&&block.every(r=>r.status==='valid')){
          const total=effects=>block.filter(r=>r.effects===effects).reduce((n,r)=>n+r.ns,0)
          paired.push((total(true)-total(false))/2e6)
        }
      }
      const result={point:group.point,camera:group.camera,status:{},
        disjointEvents:group.disjointEvents,pairedDeltaMS:stats(paired),
        crossBuildCameraMatch:runs.every(other=>JSON.stringify(other.groups[index].camera)===JSON.stringify(group.camera))}
      for(const row of rows)result.status[row.status]=(result.status[row.status]||0)+1
      for(const [label,effects] of [['on',true],['off',false]]){
        const subset=valid.filter(r=>r.effects===effects)
        const unique=key=>[...new Set(subset.map(r=>r[key]))].sort((a,b)=>a-b)
        result[label]={gpuMS:stats(subset.map(r=>r.ns/1e6)),cpuMS:stats(subset.map(r=>r.cpuMS)),
          draws:unique('draws'),triangles:unique('triangles')}
      }
      return result
    })
  }))
}

export async function run() {
  return {forward:await summarize('./trace.json'),reverse:await summarize('./reverse-trace.json')}
}

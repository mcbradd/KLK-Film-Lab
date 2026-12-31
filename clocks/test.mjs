export async function run() {
  const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const median=values=>{
    if(!values.length)return null
    const sorted=[...values].sort((a,b)=>a-b)
    return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
  }
  const runs=data.runs.map(run=>{
    const groups=run.profile.groups.map(group=>{
      const rows=group.rows,valid=rows.filter(row=>row.status==='valid')
      const paired=[]
      for(let i=0;i<rows.length;i+=4){
        const block=rows.slice(i,i+4)
        if(block.length!==4||block.some(row=>row.status!=='valid'))continue
        const sum=effects=>block.filter(row=>row.effects===effects).reduce((n,row)=>n+row.ns,0)
        paired.push((sum(true)-sum(false))/2e6)
      }
      const clocks=[]
      for(const row of valid){
        const ts=run.profile.timeOriginMS+row.issuedMS
        const closest=run.clock.reduce((best,clock)=>!best||Math.abs(clock.ms-ts)<Math.abs(best.ms-ts)?clock:best,null)
        if(closest&&Math.abs(closest.ms-ts)<=data.intervalMS)clocks.push(closest)
      }
      const ms=effects=>median(valid.filter(row=>row.effects===effects).map(row=>row.ns/1e6))
      return {point:group.point,valid:valid.length,excluded:rows.length-valid.length,onMS:ms(true),offMS:ms(false),
        pairedMS:median(paired),pairs:paired.length,clockMatches:clocks.length,
        graphicsMHz:median(clocks.map(clock=>clock.graphicsMHz)),memoryMHz:median(clocks.map(clock=>clock.memoryMHz))}
    })
    return {name:run.name,monitored:run.monitored,warm:run.warm,position:(run.name==='original')===run.reverse?2:1,
      clockCount:run.clock.length,groups}
  })
  const comparisons=[]
  for(const mode of ['position','monitored','warm']){
    const keys=['name','position','monitored','warm'].filter(k=>k!==mode)
    for(const a of runs.filter(r=>r[mode]===(mode==='position'?1:false))){
      const b=runs.find(r=>r[mode]!==a[mode]&&keys.every(k=>r[k]===a[k]))
      if(!b)continue
      a.groups.forEach((g,i)=>{
        const other=b.groups[i]
        if(g.onMS===null||other.onMS===null)return
        comparisons.push({mode,controls:Object.fromEntries(keys.map(k=>[k,a[k]])),point:g.point,
          deltaMS:other.onMS-g.onMS,firstMS:g.onMS,secondMS:other.onMS,firstMHz:g.graphicsMHz,secondMHz:other.graphicsMHz})
      })
    }
  }
  return {runs,comparisons}
}

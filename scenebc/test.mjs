export async function run() {
  const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const summary = name=>{
    const trial=t[name],diff=t.comparisons[name],rows=diff.rows.slice(0,10)
    const sum=(list,key)=>list.reduce((n,r)=>n+key(r),0)
    return {
      name,normalBytes:trial.normalBytes,leadBytes:trial.leadBytes,
      savedBytes:t.original.leadBytes-trial.leadBytes,
      matchingCamera:JSON.stringify(t.original.poses)===JSON.stringify(trial.poses),
      uploads:sum(trial.maps,row=>row.uploads),
      nonPortrait32:sum(rows.filter(row=>row.mode!=='portrait'),row=>row.full.changed32),
      portrait32:sum(rows.filter(row=>row.mode==='portrait'),row=>row.full.changed32),
      transition32:sum(diff.transition,row=>row.changed32),
      rows:rows.map(row=>({frame:row.frame,mode:row.mode,p99:row.full.p99,peak:row.full.peak,
        changed32:row.full.changed32,brightP99:row.bright.p99,bright32:row.bright.changed32})),
      transition:diff.transition
    }
  }
  return {originalNormalBytes:t.original.normalBytes,originalLeadBytes:t.original.leadBytes,
    trials:['half','bc7'].map(summary)}
}

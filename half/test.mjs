export async function run() {
  const t=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const ready=r=>r.maps.filter(m=>m.first==='load').reduce((v,m)=>v+m.bytes,0)
  const bytes=[t.original.normalBytes,t.trial.normalBytes]
  const rows=t.rows.map(r=>({frame:r.frame,mode:r.mode,p99:r.full.p99,peak:r.full.peak,
    changed32:r.full.changed32,brightP99:r.bright.p99,brightChanged32:r.bright.changed32}))
  return {
    originalNormalBytes:bytes[0],trialNormalBytes:bytes[1],savedBytes:bytes[0]-bytes[1],
    originalLeadBytes:t.original.leadBytes,trialLeadBytes:t.trial.leadBytes,
    initialSavedBytes:ready(t.original)-ready(t.trial),
    matchingCameras:JSON.stringify(t.original.poses)===JSON.stringify(t.trial.poses),
    resized:t.trial.maps.filter(m=>m.side===2048).map(m=>m.id).sort((a,b)=>a-b),
    rows
  }
}

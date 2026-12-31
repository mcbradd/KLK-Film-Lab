export async function run() {
  const trace=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const index=new Map(trace.steps.map(({phase},i)=>[phase,i]))
  const sources=new Map(trace.images.map(img=>[img.sha,img]))
  const bytes=row=>Object.values(row.levels).reduce((sum,[w,h,format])=>{
    const bpp=({6408:4,32856:4,33190:3,34836:16,33321:1,33327:4,35907:4})[format]
    if(!bpp)throw Error('Unknown format')
    return sum+w*h*bpp
  },0)
  const maps=trace.entries.filter(row=>sources.has(row.source?.sha)).map(row=>{
    const source=sources.get(row.source.sha)
    return {id:row.id,look:source.look,role:source.role,first:row.step,deleted:row.deleted,
      width:row.levels[0][0],height:row.levels[0][1],levels:Object.keys(row.levels).length,bytes:bytes(row)}
  })
  const sum=rows=>rows.reduce((n,r)=>n+r.bytes,0)
  return {matched:maps.length,uniqueSources:new Set(trace.entries.filter(r=>sources.has(r.source?.sha)).map(r=>r.source.sha)).size,
    bptc:trace.support[0],astc:trace.support[1],maps,
    stages:trace.steps.map(({phase,frame,textures},i)=>{
      const live=row=>index.get(row.step)<=i&&(!row.deleted||index.get(row.deleted)>i)
      const active=maps.filter(row=>index.get(row.first)<=i&&(!row.deleted||index.get(row.deleted)>i))
      return {phase,frame,textures,lead:active.length,leadBytes:sum(active),normalBytes:sum(active.filter(row=>row.role==='normal')),
        allocations:trace.entries.filter(live).length,nominalBytes:trace.entries.filter(live).reduce((sum,r)=>sum+bytes(r),0)}
    })}
}

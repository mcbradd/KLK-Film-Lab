export async function run(){
  const read=name=>fetch(new URL(name+'.json',import.meta.url)).then(r=>r.json())
  const [profiles,render]=await Promise.all(['profiles','render'].map(read))
  if(render.length!==72)throw new Error('Incomplete captures')
  const rows=Object.entries(profiles).map(([name,p])=>{
    const diff=p.profile.map((row,i)=>Math.abs(row[1]-profiles.shared.profile[i][1]))
    const captures=render.filter(r=>r.look.toLowerCase()===name.toLowerCase())
    return {name,facePoints:p.facePoints,matched:p.matchedWithin001,medianMM:p.medianMM,p95MM:p.p95MM,
      maximumProfileMM:Math.max(...diff),captures:captures.length}
  })
  return {frames:render.length,rows}
}

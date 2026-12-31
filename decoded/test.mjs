export async function run() {
  const {frames,poseDriftMM,runs} = await (await fetch(new URL('./trace.json',import.meta.url))).json()
  return {samples:frames.length,poseDriftMM,runs:runs.map(({revision,name,contact,pose,weights})=>{
    const sum=(j,k)=>contact.reduce((n,row)=>n+row[j][k],0)
    return {revision,name,body:sum(0,0),portrait:sum(1,0),added:sum(1,1),lost:sum(1,2),
      ...(pose?{maxMM:[0,1,2].map(j=>Math.max(...pose.map(row=>row[j]))),weightAt259_5:weights[frames.indexOf(259.5)]}:{})}
  })}
}

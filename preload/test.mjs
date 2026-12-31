export async function run(){
  const data=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  if(data.runs.map(r=>r.mode).join()!=='baseline,compile,draw,draw,compile,baseline'||
    data.primes.join()!=='2,66,156,300')throw Error('Incomplete experiment')
  const round=n=>+n.toFixed(2)
  const pass=rows=>{
    if(rows.length<300||rows.at(-1)[0]!==360||rows[0][0]>=5||rows[0][1]!==null)
      throw Error('Incomplete playback')
    const gaps=rows.slice(1).map(r=>r[1]).sort((a,b)=>a-b)
    return {samples:rows.length,gapsOverBudget:gaps.filter(g=>g>1000/24).length,
      p95MS:round(gaps[Math.ceil(gaps.length*.95)-1]),peakMS:round(gaps.at(-1)),
      peakSubmitMS:round(Math.max(...rows.map(r=>r[2]))),peakGPUms:round(Math.max(...rows.map(r=>r[3]))),
      newPrograms:rows.reduce((n,r)=>n+r[4],0)}
  }
  const runs=data.runs.map(({mode,readyMS,warmMS,programs,textures,passes,parity})=>{
    if(parity.length!==10)throw Error('Missing parity view')
    const peak=(type,key)=>Math.max(...parity.map(p=>p[type][key]))
    return {mode,readyMS,warmMS,programs,textures,cold:pass(passes.cold),warm:pass(passes.warm),
      parity:{peak:peak('baseline','peak'),changed:peak('baseline','changed'),over8:peak('baseline','over8'),
        repeatPeak:peak('repeat','peak'),repeatChanged:peak('repeat','changed'),repeatOver8:peak('repeat','over8')}}
  })
  return {build:data.build,chrome:data.chrome,renderer:data.renderer,resolution:data.resolution,primes:data.primes,runs}
}

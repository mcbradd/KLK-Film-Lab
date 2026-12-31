export async function run(){
  const t=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  if(t.rows.length!==62 || t.rows.some(r=>r.angles.length!==73))throw new Error('Incomplete orbit')
  const points=t.rows.flatMap(r=>r.angles)
  const peak=t.rows.find(r=>r.frame===310)
  const front=peak.angles[0].intensity
  const rear=peak.angles[36].intensity
  const maximumDelta=Math.max(...points.map(p=>Math.abs(p.fixed-p.intensity)))
  const fixedVariation=Math.max(...t.rows.map(r=>Math.max(...r.angles.map(p=>p.fixed))-Math.min(...r.angles.map(p=>p.fixed))))
  return {frames:t.rows.length,yaws:peak.angles.length,frame:peak.frame,front,rear,
    dropPct:100*(front-rear)/front,maximumDelta,fixedVariation,directedError:t.directedError,
    rearIrradianceP95:peak.angles[36].deltaP95,domeMetres:t.dome,maximumCameraMetres:t.maximum,
    maximumCameraFrame:t.frame}
}

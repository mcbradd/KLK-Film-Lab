export async function run(){
  const data=await (await fetch(new URL('./result.json',import.meta.url))).json()
  const {samples,frames,bones,peakDegrees,channels,peakFrame,peakBone,gains}=data
  if(frames!==65 || bones!==56 || samples.length!==frames) throw Error('Incomplete probe')
  const peak=(rows,column)=>Math.max(...rows.map(row=>row[column]))
  const whole=samples.filter(([f])=>Number.isInteger(f))
  const fractional=samples.filter(([f])=>!Number.isInteger(f))
  const measured={whole:peak(whole,2),quarterSamples:peak(fractional,2),
    halfBake:peak(samples,3),quarterBake:peak(samples,4)}
  if(Object.keys(measured).some(key=>measured[key]!==peakDegrees[key]))
    throw Error('Peak mismatch')
  const worst=fractional.find(row=>row[2]===measured.quarterSamples)
  if(worst[0]!==peakFrame || gains.some((v,i)=>v!==worst[1][i]))
    throw Error('Peak pose mismatch')
  return {frames,bones,comparisons:frames*bones,peakDegrees:measured,channels,peakFrame,peakBone,gains}
}

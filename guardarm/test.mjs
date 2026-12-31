import samples from './samples.mjs'
export function run(){
  const {guardSeconds,activeSeconds,roundtrip,rows}=samples
  const guardFrame=guardSeconds*24-1
  const activeFrame=activeSeconds*24-1
  const keys=new Float32Array([guardSeconds,activeSeconds])
  const bits=new Uint32Array(keys.buffer)
  if(bits[1]-bits[0]!==1||activeFrame>=298)throw Error('Guard timing')
  if(rows.length!==15||rows.some(r=>r.frame<298&&r.gatedMM!==0||r.frame>=298&&r.gatedMM!==r.plainMM))throw Error('Driver mismatch')
  const early=rows.filter(r=>r.frame<298)
  const worst=early.reduce((a,b)=>b.plainMM>a.plainMM?b:a)
  if(!worst.plainMM||roundtrip.endMM!==0||roundtrip.new||roundtrip.newOpposed||roundtrip.errorMM>=.002)throw Error('Guard check')
  return {guardSeconds,activeSeconds,guardFrame,activeFrame,earlyWindowFrames:298-guardFrame,poses:513,rows,worst,roundtrip}
}

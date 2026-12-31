import samples from './samples.mjs'
export function run(){
  const {protected:strong,revised,roundtrip,extraBytes}=samples
  const summarize=({trials,reference})=>{
    if(trials.length!==72)throw Error('Incomplete grid')
    const rows=trials.map(r=>({...r,pass:r.new===0&&r.newOpposed===0&&r.maxLengthRise<=1e-8&&r.maxP95Rise<=1e-8}))
    const viable=rows.filter(r=>r.pass&&r.errorMM<.002).sort((a,b)=>a.rank-b.rank||a.keys-b.keys)
    return {reference,trials:rows,smallest:viable[0]}
  }
  if(roundtrip.new||roundtrip.newOpposed||roundtrip.endMM||roundtrip.maxLengthRise>1e-8||roundtrip.maxP95Rise>1e-8||roundtrip.errorMM>.002)throw Error('Round trip failed')
  return {poses:513,protected:summarize(strong),revised:summarize(revised),roundtrip:{rank:4,keys:33,extraBytes,...roundtrip}}
}

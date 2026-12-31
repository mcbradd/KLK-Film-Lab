export async function run(){
 const read=async name=>(await fetch(new URL(name,import.meta.url))).json()
 const {three,blender,runs}=await read('trace.json')
 const pair=await read('pair.json')
 if(pair.rows.length!==3392||pair.reverse.some(([f,show,a])=>show!==(f<68)||a<0||a>1))throw Error('Reassembly mismatch')
 const variants=runs.map(({step,keys,bytes,rows},i)=>{
  const withheld=rows.filter(([f])=>f*32%1)
  if(withheld.length!==2176||rows.some(([f],j)=>f!==j/64))throw Error('Missing frame')
  return {step,keys,bytes,engine:i===4?'Blender':'Three.js',withheld:withheld.length,
   peakProbeMM:Math.max(...rows.map(r=>r[1])),peakBetweenMM:Math.max(...withheld.map(r=>r[1])),
   peakGripMM:Math.max(...rows.map(r=>r[2]))}
 })
 return {three,blender,variants,pairedFrames:pair.rows.length,pairedPeakMM:Math.max(...pair.rows),seeks:pair.reverse.length}
}

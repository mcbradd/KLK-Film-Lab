export async function run(){
  const {keys,between,meshes,vertices,tracks,frames,gate,bytes}=await (await fetch(new URL('./result.json',import.meta.url))).json()
  if(frames.length!==143||meshes!==24||tracks!==14||gate.join()!=='0,0,1,1,0,0')throw Error('Unexpected carrier')
  const samples=frames.reduce((n,f)=>n+f.samples,0)
  if(samples!==keys.samples+between.samples||samples!==4576)throw Error('Incomplete comparison')
  const peakVertexMM=Math.max(...frames.map(f=>f.peakVertexMM))
  if(peakVertexMM!==Math.max(keys.peakVertexMM,between.peakVertexMM))throw Error('Peak mismatch')
  return {keys,between,samples,vertices,tracks,bytes,peakVertexMM,comparisons:samples*vertices}
}

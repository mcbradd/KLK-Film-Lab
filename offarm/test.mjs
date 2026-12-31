export async function run(){
  const read = file => fetch(new URL(file, import.meta.url)).then(r=>r.json())
  const [t,p] = await Promise.all([read('./trace.json'),read('./pixels.json')])
  if(t.changed!==7 || t.frame!==299 || t.weights.length!==4) throw new Error('Unexpected morph sample')
  const samples = [
    {method:'original',worldMM:t.originalMM,surfaceNdc:t.surfaceOriginalNdc,shadowNdc:t.shadowOriginalNdc},
    {method:'patched',worldMM:t.correctedMM,surfaceNdc:t.surfaceNdc,shadowNdc:t.shadowNdc}
  ]
  return {frame:t.frame,vertices:t.vertices,changed:t.changed,packedBytes:t.bytes,wireBytes:t.wireBytes,
    samples,pixels:p,worldReduction:t.originalMM/t.correctedMM}
}

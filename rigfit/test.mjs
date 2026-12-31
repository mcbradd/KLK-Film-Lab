export async function run() {
  const read=name=>fetch(new URL(name,import.meta.url)).then(r=>r.json())
  const [t,check]=await Promise.all([read('./trace.json'),read('./verify.json')])
  const crossing=t.rows.filter(r=>r.contacts.all.proper)
  const head=t.rows.map(r=>r.contacts.head)
  const get=frame=>t.rows.find(r=>r.frame===frame).contacts
  return {frames:t.frames,patchTriangles:t.patch.length,sourceFaces:t.originalFaces,trialFaces:t.correctedFaces,
    first:crossing[0].frame,last:crossing.at(-1).frame,crossingSamples:crossing.length,
    peakPairs:Math.max(...crossing.map(r=>r.contacts.all.proper)),
    maxOpposingFaces:Math.max(...crossing.map(r=>new Set(r.contacts.all.pairs.map(pair=>pair[1])).size)),
    headMinimumMM:Math.min(...head.map(row=>row.minMM)),headHits:head.filter(row=>row.proper).length,
    frame285:{headMM:get(285).head.minMM,neckMM:get(285).neck.minMM,hits:get(285).all.proper},
    checkCount:check.length,checkErrorMM:Math.max(...check.map(r=>r.maxMM)),
    checkedPairs:check.map(r=>[r.frame,r.pairs])}
}

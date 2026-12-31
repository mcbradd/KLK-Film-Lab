import fs from 'node:fs'
import assert from 'node:assert/strict'
import {paths} from './paths.js'
import {plots} from './plots.js'
const root=new URL('./',import.meta.url)
const json=url=>JSON.parse(fs.readFileSync(url,'utf8'))
globalThis.fetch=async url=>{
 assert.ok(url.href.startsWith(root.href))
 return {ok:true,json:async()=>json(url)}
}
assert.deepEqual(paths.flatMap(p=>p.ids).sort(),Object.keys(plots).sort())
for(const group of paths)assert.ok(group.ids.includes(group.lead))
const same=['socket','morph','strength','filament','retry','spacing','layers','preference','hinge','subhair','mute','quathair','clearance','elbow','grip','studio','hair','hairfit','rig','blade','revision','mount','wings','gaze','ground','transport','clock','sync']
const cases={}
for(const [id,plot] of Object.entries(plots)){
 const directory=new URL(id+'/',root)
 const study=json(new URL('study.json',directory))
 for(const key of ['title','question','method','finding','limitation','next'])assert.ok(study[key]?.trim(),id+' '+key)
 assert.ok(!/[ÂÃ�]/.test(JSON.stringify(study)),id+' text encoding')
 for(const ref of study.sources){
  assert.ok(ref.title&&ref.note&&ref.url)
  if(ref.url.startsWith('./'))assert.ok(fs.existsSync(new URL(ref.url,root)),ref.url)
  else assert.ok(ref.url.startsWith('https://'),ref.url)
 }
 const raw=json(new URL('result.json',directory))
 const [title,values]=plot(raw)
 assert.ok(title&&values.length&&values.every(([label,v])=>label&&Number.isFinite(v)&&v>=0),id)
 const {run}=await import(new URL('test.mjs',directory))
 const actual=JSON.parse(JSON.stringify(await run()))
 if(same.includes(id))assert.deepEqual(actual,raw,id+' baseline')
 cases[id]=actual
}
assert.deepEqual(cases.spacing.sampledBracketMM,[71.435,71.436])
assert.ok(cases.retry.latePause&&cases.retry.lateMute&&cases.retry.runs[1].firstClick)
assert.equal(cases.take.comparisons,1568)
assert.ok(cases.take.channels.every(c=>Math.max(c.keyMicrodegrees,c.betweenMicrodegrees,c.heldMicrodegrees)<6))
assert.equal(cases.edge.measures[3].frontDelta,0)
assert.ok(cases.edge.measures[2].detailGain>3)
assert.equal(cases.layers.wide.bankContactFrames,0)
assert.equal(cases.layers.wide.gorgetContactFrames,0)
assert.equal(cases.layers.narrow.bankContactFrames,16)
assert.equal(cases.sweep.passes.length,4)
assert.equal(cases.hinge.original.outside40mm,286)
assert.ok(cases.hinge.original.maxPivotRadiusMM>400&&cases.hinge.original.maxPivotRadiusMM<500)
assert.equal(cases.wings.filter.cutoffMetres,.04)
assert.equal(cases.wings.filter.retained,21012)
assert.equal(cases.wings.outside40mm.anyCrossing,286)
assert.equal(cases.combined.passes.length,4)
assert.ok(cases.combined.passes.filter(p=>p.candidate).every(p=>p.hairPixels>0&&p.tiltedPixels>0&&p.postFoldPixels===0))
assert.equal(cases.delivery.savedBytes,16965376)
assert.equal(cases.quathair.strict.introduced,0)
assert.equal(cases.subhair.corrected.added,0)
assert.equal(cases.mute.runs[1].denied,1)
assert.equal(cases.turnlight.worse,0)
assert.ok(cases.orbit.transport.retainedYaw&&cases.orbit.transport.resumed)
assert.equal(cases.wind.channels.restored.peakChannelDelta,0)
assert.equal(cases.contrast.improved,23)
assert.equal(cases.webp.savedBytes,6129644)
assert.equal(cases.tubes.passes.length,4)
assert.equal(cases.lens.filter(row=>row.changed===23).length,2)
assert.equal(cases.cloth.results.swept.thin.missed,0)
assert.equal(cases.strip.results[1].framesOver,0)
assert.equal(cases.cache.resumeErrorMm,0)
assert.equal(cases.trails.tube8.maxOrbitDriftMm,0)
console.log(Object.keys(cases).length,'studies executed,',same.length,'complete JSON comparisons')
const [baseAudio,retryAudio,noStorage]=cases.preference.runs
assert.ok(baseAudio.deniedInWindow>1&&retryAudio.deniedInWindow===1)
assert.ok(retryAudio.firstClick&&retryAudio.mutedAfterReload&&!retryAudio.reloadCalls)
assert.ok(noStorage.storageErrors&&noStorage.unmuted)
assert.equal(cases.filament.single.affectedAfter+cases.filament.single.newHeadSamples+cases.filament.single.newBodySamples,0)
assert.equal(cases.filament.single.affectedBefore,19)
assert.deepEqual([cases.strength.poses,cases.strength.before,cases.strength.after,cases.strength.newHead],[481,80,0,0])
assert.equal(cases.fraction.comparisons,3640)
assert.equal(cases.fraction.peakFrame,166.5)
assert.equal(cases.socket.unintended.length+cases.socket.missing.length,0)
assert.equal(cases.socket.poses,286)
assert.ok(cases.refit.contact.peakPalmMM<.001&&cases.refit.contact.catchWristMM>20)
assert.ok(cases.morph.runs[2].independentOffsetMM<.22&&cases.morph.runs[0].independentOffsetMM>3)
const geometry=json(new URL('mechanism/links.json',root))
assert.equal(geometry.length,286)
const arms=[]
geometry.forEach(([frame,links],i)=>{
 assert.equal(frame,155+i/2)
 assert.equal(links.length,10)
 for(const [name,a,b,r,t] of links){
  assert.ok(r>0&&t>0)
  if(name.startsWith('arm'))arms.push(Math.hypot(...a.map((x,k)=>x-b[k])))
 }
})
assert.equal(arms.length,1716)
assert.deepEqual([Math.min(...arms),Math.max(...arms)].map(x=>+x.toFixed(4)),cases.socket.armLengthMM)

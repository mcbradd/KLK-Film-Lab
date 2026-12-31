export const plots={
 elbow:d=>['Peak elbow step · mm',[['Original',Math.max(...d.authored.stepMm)],...d.trials.map(r=>[r.limitMm+' mm cap',Math.max(...r.stepMm)])]],
 clock:d=>['Seeks in 20 runs',d.summary.map(r=>[r.variant,r.assignments])],
 tubes:d=>['Bright pixels blocked by the core',d.passes.map((r,i)=>[r.sides+' sides / '+(i+1),r.hidden])],
 playback:d=>['95th percentile interval · ms',d.runs.map((x,i)=>['Pass '+(i+1),x.p95Ms])],
 orbit:d=>['Peak callback gap · ms',d.runs.map(({moving,rows},i)=>[(moving?'Orbit ':'Fixed ')+(i+1),Math.max(...rows.slice(1).map((r,j)=>r[0]-rows[j][0]))])],
 rig:d=>['Changed indices per source rig',d.slice(0,3).map(r=>[r.file.slice(6,-4),r.indexMismatch])],
 cloth:d=>['Missed thin contacts',Object.entries(d.results).map(([k,r])=>[k,r.thin.missed])],
 contact:d=>['Peak gap · mm',['copiedAngles','fixedWorldOffset','rotatingGrip'].map(k=>[k,d[k].peakMm])],
 grip:d=>['Frame 1 marker gap · mm',['authored','release'].map(k=>[k,d[k].gapMm[1]])],
 trails:d=>['Triangle count',['ribbon','tube8','tube12'].map(k=>[k,d[k].triangles])],
 sync:d=>['Seeks after scrub · 180 ms delay',d.cases.filter(r=>r.speed===1&&r.scrub&&!r.audioStall&&!r.stalled&&r.seekDelayMs===180).map(r=>[r.policy,r.seeks])],
 transport:d=>['Peak clock drift · ms · no forced stall',d.runs.filter(r=>!r.stalled).map(r=>[r.speed+'×',r.peakDriftMs])],
 gaze:d=>['Interior crossings',[['Export',d.baseline.interiorCrossings],['Proposed fit',d.fitted.interiorCrossings]]],
 wings:d=>['Samples with crossings',[['Whole frames',d.frames.anyCrossing],['Half steps',d.halfSteps.anyCrossing],['Outer only',d.outside40mm.anyCrossing]]],
 strip:d=>['Residual overlap · mm · 60 mm obstacle',d.results.slice(0,4).map(r=>[r.mode+' × '+r.subdivisions*4,r.residualMm])],
 cache:d=>['Solver steps for 121 seeks',[['Replay',d.replaySteps],['Baked',d.cachedSteps]]],
 texture:d=>['Image payload · MB',['original','lossless','hybrid'].map(k=>[k,d.images.reduce((a,x)=>a+x[k],0)/1e6])],
 webp:d=>['Standalone HTML · MB',[['Original',d.original/1e6],['WebP',d.candidate/1e6]]],
 ground:d=>['Mismatched seeks',[['Visited only',d.historyMismatch],['Active cues',d.indexedMismatch]]]
}
export async function plot(id,host){
 host.replaceChildren()
 if(!plots[id])return
 const [caption,values]=plots[id](await (await fetch(id+'/result.json')).json())
 if(host.dataset.study!==id)return
 const title=document.createElement('small');title.textContent=caption;host.append(title)
 const max=Math.max(...values.map(r=>r[1]),1e-8)
 for(const [key,n] of values){
  const row=document.createElement('div'),label=document.createElement('span'),track=document.createElement('div'),bar=document.createElement('i'),amount=document.createElement('span')
  label.textContent=key.replace(/([a-z])([A-Z])/g,'$1 $2')
  amount.textContent=n.toLocaleString('en-US',{maximumFractionDigits: n<0.01?6:2})
  bar.style.width=(n/max*100)+'%'
  track.append(bar);row.append(label,track,amount);host.append(row)
 }
}

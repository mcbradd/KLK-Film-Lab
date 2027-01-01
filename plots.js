const swapArea=d=>['Median reduction in held swap area · %',d.groups.filter(g=>g.step<1).map(g=>[g.f+(g.guard?' protected':' plain'),g.held.medianReduction])]
const primeBars=(d,k='peakGapMS')=>[({peakGapMS:'Longest callback gap · ms',restoreMS:'Preparation through frame zero · ms',openingSamples:'Callbacks during contact',keyToFirstMS:'Play to first callback return · ms'})[k],d.trials.map(r=>[({'2':'F2','14':'F14',both:'Both',none:'None',off:'Hidden',peak:'Ring'})[r.prime]+' '+(r.profile+1),r[k]])]
const ringLabels=['Wrist','By 6.2','By 8']
export const plots={
 spincloth:d=>['Minimum center width · %',d.trials.flatMap(t=>t.measures.map(m=>[t.spin+'° · '+m.method,m.minimum]))],
 fanseek:d=>['Position track and decoded slots · bytes',[['Full rows',d.fullBytes],...d.trials.map(t=>[t.block+' keys per block',t.storage])]],
 padcontact:d=>['Gap at full bend · % of nominal base width',d.trials.flatMap(t=>[[t.method+' · upper',t.bent.upper],[t.method+' · lower',t.bent.lower]])],
 fingertip:d=>['Minimum volume retained · %',d.trials.map(t=>[t.angle+'° · '+t.segments+' segments',t.minimum])],
 satinloop:d=>['Narrowest span between hems · %',d.trials.flatMap(t=>[['Fixed '+t.roll+'°',t.fixed.minWidthPercent],['Carried '+t.roll+'°',t.carried.minWidthPercent]])],
 seamgrid:d=>['Largest gap with separate grids · µm',d.trials.map(t=>[t.bits+' bit',+(t.separate.gapMM*1000).toFixed(3)])],
 padseam:d=>['Central opening at full squeeze · mm²',d.trials.map((t,i)=>[['Even','Half correction','Full correction'][i],t.peakAreaMM2])],
 support:d=>['Largest hip drop with both boots planted · mm',Object.entries(d).map(([width,t])=>[width+' mm',t.biased.peak_drop_mm])],
 griparc:d=>['Largest center miss · mm',d.trials.map((t,i)=>[['Blend points','Rigid wheel','Moving pivot'][i],t.peakMiss])],
 pressure:d=>['Largest grid edge length change · %',d.trials.map((t,i)=>[['Whole ring','Split seam','Projection','Local spread'][i],t.peakEdgeChangePercent])],
 silktorque:d=>['Frame of greatest positive turn along the coupled ribbon',d.trials.map(t=>['Point '+t.station,t.frame])],
 foldpair:d=>['Deepest saved centerline below the fabric by fold height · mm',d.trials.map(t=>[t.liftMM+' mm',t.oldDepthMM])],
 sleevehair:d=>['Peak overlap at sampled frames with reused motion · mm',d.trials.map(t=>[t.travelMM+' mm',t.oldOverlapMM])],
 inertia:d=>['Overshoot after the stop by damping setting · mm',[
  ...d.cloth.trials.map(t=>['Cloth '+t.damping,t.overshootMM]),
  ...d.hair.trials.map(t=>['Hair '+t.damping,t.overshootMM])
 ]],
 bindroll:d=>['Peak wrist-center gap · mm',[
  ...d.trials.map(t=>['Copy '+t.roll+'°',t.copyPeakMM]),['Rebased',Math.max(...d.trials.map(t=>t.rebasedPeakMM))]
 ]],
 reach:d=>['Largest change in elbow velocity · ° per frame',[
  ...d.trials.map(t=>['Lock '+t.guess+'%',t.locked.peakFlexDelta2Deg]),['Ease 100%',d.trials[2].free.peakFlexDelta2Deg]
 ]],
 pairshift:d=>['Same total with different pairs · poses out of 41',d.rows.map((r,i)=>[['Swap','Rigid','Lift R'][i],r.hidden])],
 loomphase:d=>['Peak changed pixels per pose',[['Flat uniform',Math.max(...d.map(r=>r.flat))],['Attribute',Math.max(...d.map(r=>r.attribute))],['Clock +0.25 s',Math.max(...d.map(r=>r.control))]]],
 strandfit:d=>['Added overlaps by rounding method',d.rows.map((r,i)=>[['Nearest','Angle','Joint'][i],r.added])],
 coverage2026:d=>['Mean coverage error in pixels',d.modes.map((name,j)=>[name,d.trace.reduce((s,r)=>s+r[3+j][0],0)/(255*d.trace.length)])],
 clipjoin:d=>['Poses with a mismatch',d.trials.map(t=>[t.guard?'Shared key':'Hold last',t.misses])],
 spinclock:d=>['Peak heading error · degrees',d.map(r=>[r.mode,r.peakDegrees])],
 lidprecision:d=>['Poses with triangle area warnings out of 64',d.totals.map(v=>[v.label,v.warningFrames])],
 rafresume:d=>['Whole-frame reversals · 180 resumes per interval',d.trials.map(v=>[v.intervalMs+' ms',v.wholeBins])],
 layerseek:(d,offset=0)=>{
  const trial=d.cases.find(v=>v.offset===offset)
  return ['One-frame windows per layer',[
   ['Collar crossings',trial.collar.hits],['Collar misses',trial.collar.discreteMisses],['Collar unresolved',trial.collar.uncertain],
   ['Shoulder crossings',trial.shoulder.hits],['Shoulder misses',trial.shoulder.discreteMisses],['Shoulder unresolved',trial.shoulder.uncertain]
  ]]
 },
 hairfollow:d=>['Crossings during the fast lift · 769 samples',[['24 Hz bake',d.sharpLift.baked24.crossings],['96 Hz bake',d.sharpLift.baked96.crossings],['Direct solve',d.sharpLift.live.crossings]]],
 'neck-sanity':d=>['Peak mapped normal split · degrees',[['Matching UVs',d.baseline.peakMappedDeg],['Mirrored UVs',d.mirrored.peakMappedDeg],['Reversed sample',d.corrected.peakMappedDeg],['Flat sample',d.flat.peakMappedDeg],['Weight change',d.weightDelta.peakMappedDeg]]],
 precision:d=>['Frames reached · whole pixels with fine adjustment',d.trials.map(v=>[v.mode,v.integerWithFine])],
 hairfinal:d=>['Changed pixels in the opening box',d.samples.map(r=>[r.frame+' '+r.view,r.B.changed])],
 recovery:d=>['Audio clock advance · ms',d.summary.map(v=>[v.size.join('×'),v.audioAdvance*1000])],
 haircap:d=>['Changed pixels outside the opening box',[['Diagonal A',d.A.outside],['Diagonal B',d.B.outside]]],
 hairpose:d=>['Visible opening · pixels',[['49 directed',d.directed49.browser.visible],['180 profile',d.profile180.visible],['285 raised',d.raised285.browser.visible]]],
 hairmark:d=>['Rays reaching the far side · percent',Object.entries(d).map(([k,v])=>[k,v.farPct])],
 touchqa:d=>['Yaw left after Reset · degrees',d.summary.map((v,i)=>[i?'Landscape':'Portrait',v.resetYaw])],
 touchfix:d=>['Successful first taps out of four',d.views.map(v=>[v.width+(v.patched?' revised':' native'),v.play])],
 tapstudy:d=>['Missed taps by drag and wait',d.tapGrid.map(([px,ms,ok,n])=>[px+'px '+ms+'ms',n-ok])],
 gesture:d=>['Pointer captures released',d.checks.map(c=>[c.size.join('×'),c.released])],
 joinview:d=>['Mean brightness step',d.seam.map((r,i)=>[r.name+' '+['upper','lower','full'][i%3],r.mean])],
 joinplay:d=>['Longest callback interval · ms',d.runs.map(r=>[r.view,r.peak])],
 assembly:d=>['Peak callback interval · ms',d.runs.map((r,i)=>[r.name+' '+(i+1),r.peak])],
 neckview:d=>['Mean brightness step',d.seam.map((r,i)=>[r.name+' '+['upper','lower','full'][i%3],r.mean])],
 neckjoin:d=>['Maximum split · degrees',[['Original',d.before.maxSplit],['Joined',d.after.maxSplit]]],
 texseam:d=>['Median color difference at 285',['Original','Patched'].flatMap((v,i)=>['upper','lower'].map((k,j)=>[v+' '+k,d.frame285[i+1][0][j]]))],
 throat:d=>['Lower brightness step',d.trials.filter(r=>r.control==='111').map(r=>[r.model,r.lower])],
 chinlight:d=>['95th percentile normal error · degrees',d.rows.map(r=>[r.name,r.errors[1]])],
 headcheck:d=>['Median distance to shared head · mm',d.rows.filter(r=>r.captures).map(r=>[r.name,r.medianMM])],
 chinproof:d=>['Directed pixels changing above ten levels',d.frames.filter(t=>t.view==='directed').map(r=>['Frame '+r.frame,r.gt10])],
 chinshape:d=>['Peak strain across the extended patch · %',Object.entries(d.variants).map(([name,r])=>[name,r.peakPct])],
 chinview:d=>['Directed pixels changing above ten levels',d.frames.filter(t=>t.view==='directed').map(r=>['Frame '+r.frame,r.gt10])],
 chinfit:d=>['Worst edge across the full region · %',d.trials.map(r=>[r.name,r.peak.value])],
 jaw:d=>['Local peak edge strain · %',[['Original',d.originalStrainPct.value],['Head control',d.controlStrainPct.value]]],
 midface:d=>['Landmark error · % of eye spacing in Mid',d.landmarks.map((k,i)=>[k,d.rows[1].errorPct[i]])],
 skyfix:d=>['Star drift from frame 36 to 54 · px',[['Original',d.baseline[2]],['Anchored',d.trial[2]]]],
 stability:d=>['Frames with correlation ≥ 0.70',d.tracks.map((t,i)=>[['Upper right','Upper left','Brightest'][i],t.accepted])],
 travel:d=>['Head width at frame 54 · px',[['Full motion',d.head.actual[2]],['Fixed camera',d.head.fixedCamera[2]],['Fixed pose',d.head.fixedPose[2]]]],
 wavemotion:d=>['Most partial edge pixels changing above ten levels',[0,130,180,225].map(a=>[a+'°',Math.max(...d.views.filter(v=>v.yaw===a).map(v=>v.edgeGT10))])],
 waveguard:d=>['Changed actor pixels above ten RGB levels',d.views.filter(r=>r.mode!=='base').map(r=>[({directed:'Front',oblique:'45°',behind:'Rear'})[r.view]+(r.mode==='guard'?' masked':''),r.overActor])],
 wavefade:d=>['Rear samples above threshold at frame 310',[['Stage','stage'],['Box','box'],['Silhouette','preserve']].map(([k,v])=>[k,d.summary[v].rear[1][1]])],
 wavefilm:d=>['Changed pixels outside the actor',d.views.map(r=>[(r.view==='directed'?'Front':'Rear')+(r.mode==='single'?' × 1':' × 3'),r.outside])],
 waveseat:d=>['Frame 310 · silhouette behind a ring (%)',[['Wide × 1',d.wide.single.directOverlapPct],['Wide × 3',d.wide.orthogonal.directOverlapPct],['Thin × 1',d.thin.single.directOverlapPct],['Thin × 3',d.thin.orthogonal.directOverlapPct]]],
 wave:d=>['Worst angular coverage · degrees',Object.entries(d.results).map(([k,v])=>[k,v.summary.degrees.min])],
 heartturn:d=>['Rear pixels newly at the RGB ceiling',d.frames.map(t=>['Frame '+t.frame,t.rearNewClip])],
 heart:d=>['Frame 310 · pixels above ten levels',d.views.map(r=>[r.view,r.gt10])],
 surround:d=>['Light intensity at frame 310',[['Front',d.front],['Rear',d.rear],['Fixed rear',d.front]]],
 island:d=>['Smaller pupil · affected pixels',d.pairs.flatMap(t=>[['Front '+t.frame,Math.min(...t.front)],['Offset '+t.frame,Math.min(...t.tilted)]])],
 fringe:d=>['Disagreements with color reference',[['Hair weights',d.summary.weightAny],['Connected',d.summary.component],['Centroid',d.summary.centroid],['Per hit',d.summary.maxRGB70]].map(([k,v])=>[k,v[1]+v[2]])],
 eyetime:d=>['Peak error during playback · mm',d.trials.map(t=>[t.name+' '+t.pair,t.peakErrorMM])],
 eyeview:d=>['Both pupils · minimum visible % over ±10°',[['Front',100*d.front],['Offset',100*d.best.min]]],
 blinkfit:d=>['Visible edge samples at frame 102',d.views.map(r=>[r.angle==='direct'?'Directed':r.angle+'°',r.visible[0]])],
 iris:d=>['Frame 102 · changed pixels inside 5.45 mm',d.frames.filter(r=>r.frame===102).map(r=>[r.view,r.iris])],
 seamblink:d=>['Central triangle crossings at closure',[['Right',d.right.blink.centralCrossings],['Left',d.left.blink.centralCrossings]]],
 sight:d=>['Yaw at full portrait occlusion · degrees',d.transitions.map(t=>['Frame '+t.frame,t.full[1]])],
 lids:d=>['Maximum exposure lost to portrait · percentage points',d.maxOcclusion.map(r=>[r.label,r.points])],
 glance:d=>['Frame 28.625 · changed pixels above 10 levels',d.frames.filter(r=>r.frame===28.625).map(r=>[r.view,r.gt10])],
 eyetrack:d=>['Peak cue error · mm',[['Linear',d.original.mm],['Cubic',d.cubic.mm]]],
 offarm:(d,k='worldMM')=>[({worldMM:'Position error · mm',surfaceNdc:'Surface error · NDC × 1 million',shadowNdc:'Shadow error · NDC × 1 million'})[k],d.samples.map((r,i)=>[i?'Patched':'Original',r[k]*(k==='worldMM'?1:1000000)])],
 guardarm:d=>['Forced Final displacement · mm',[297.999,297.99999,298,300].flatMap((f,i)=>{const r=d.rows.find(t=>t.frame===f),label=['A','B','298','300'][i];return [[label+' GLB',r.plainMM],[label+' gate',r.gatedMM]]})],
 bakeview:(d,k='peakGapMS')=>[({peakGapMS:'Longest callback gap · ms',gpuMedianMS:'Median GPU query · ms',gpuPeakMS:'Longest GPU query · ms',cpuMedianMS:'Median callback duration · ms'})[k],d.trials.map(t=>[(t.name==='original'?'Base':'GLB')+' '+t.pair,t[k]])],
 bakearm:(d,k='errorMM')=>[({errorMM:'Peak error · micrometres',new:'New crossing pairs over time',newOpposed:'New opposed faces over time'})[k],d.revised.trials.filter(r=>r.rank===4).map(r=>[r.keys+' keys',r[k]*(k==='errorMM'?1000:1)])],
 affview:(d,k='directed')=>['Pixels changing by over 10 levels',d.candidates.flatMap((c,i)=>c.views.filter(v=>v.view===k).map(v=>[(i?'Tight ':'Strong ')+v.frame,v.gt10]))],
 arcfix:d=>['Edge strain at frame 298 · p95 (%)',[['Original',d.protected.atSwitch[0]],['Strong',d.protected.atSwitch[1]],['Tight',d.revised.atSwitch[1]]]],
 deptharm:(d,k='medianMM')=>[({medianMM:'Median per pose · mm',peakMM:'Peak combined length · mm',longestMM:'Longest single crossing · mm',large:'Segments at least 5 mm long'})[k],[['Original',d.baseline[k]],['Weights',d.trial[k]]]],
 finalarm:(d,k='new')=>[({new:'New crossings across sampled poses',removed:'Removed crossings across poses',negative:'New opposed faces across poses',highest:'Maximum strain · %',peakMM:'Peak displacement · mm'})[k],d.trials.map(r=>[r.scale?'×'+r.scale.toFixed(5).replace(/0+$/,'').replace(/\.$/,''):'Original',r[k]])],
 wearvis:(d,k='severeDirectedPct')=>[({severeDirectedPct:'Severe edge length in shot · %',severeMeanPct:'Mean visible edge length · %',severeAnyPct:'Visible from any direction · %',worstDirectedPct:'Worst edge in shot · %'})[k],d.frames.map(f=>[f.look+' '+f.frame,f[k]])],
 worn:d=>['Worst body strain · p95 (%)',Object.entries(d.looks).map(([name,v])=>[name,v.bodyP95.value])],
 skin09:(d,k='elbowMM')=>['Peak displacement · mm',d.rows.map(r=>[r.look+' '+r.frame,r[k]])],
 pose:(d,k='addedSamples')=>[({addedSamples:'Samples with new crossings · %',higherStrain:'Samples with higher p95 strain · %',peakAfter:'Worst corrected strain · p95 (%)'})[k],d.slice().sort((a,b)=>a.step-b.step).map(r=>[(r.name.startsWith('outer')?'Lock':'Fit')+' ×'+r.step,k==='peakAfter'?r[k]:r[k]*100/r.samples])],
 exposed:(d,k='severeVisibleAnyPct')=>['Severely strained area in view · %',d.frames.map(f=>['F'+f.frame,f[k]])],
 bend:(d,k='frame7Pct')=>[({frame7Pct:'Frame 7 edge strain · p95 (%)',peakP95Pct:'Worst pose · p95 (%)',handDriftMM:'Peak hand drift · mm'})[k],['linear','weight','full','feather'].map((m,i)=>[['Original','Weights','Full DQ','Local DQ'][i],d[m][k]])],
 start:(d,k='peakGapMS')=>[({peakGapMS:'Longest gap · ms',prepMS:'Preparation · ms',firstMotionMS:'Input to change · ms',lateCount:'Gaps over 41.67 ms'})[k],d.trials.map(r=>[(r.mode==='prime'?'Short':'Full')+' '+r.pair,r[k]])],
 topology:d=>['Peak 95th percentile edge length change · %',Object.entries(d).flatMap(([k,m])=>Object.entries(m.regions).map(([joint,r])=>[(k==='armor'?'Armor':'Suit')+' '+({LeftForeArm:'L',RightForeArm:'R',Neck:'neck'})[joint],r.peakP95Pct]))],
 early:d=>['Input to first changed capture · ms',d.trials.filter(t=>t.playing).map(t=>[({ready:'Ready',queue:'Queued',full:'Prepared'})[t.mode],t.firstMotionMS])],
 blind:d=>['Median outline change · %',d.cuts.flatMap(r=>[['F'+r.frame+' cut',r.medianChangePct],['F'+r.frame+' next',r.medianControlPct]])],
 reopen:d=>['Peak deformation error · micrometres',[['Blender',1000*d.blend.peakMM],['GLB',1000*d.glb.peakMM]]],
 neck:d=>['Crossing pairs before and after the adjustment',d.checks.filter(r=>r[1]>0).flatMap(r=>[['F'+r[0]+' before',r[1]],['F'+r[0]+' after',r[2]]])],
 fullprime:(d,k='prepMS')=>[({prepMS:'Total preparation · ms',firstPlayMS:'Play to first callback return · ms',peakGapMS:'Longest callback gap · ms',openingPeakMS:'Longest opening gap · ms'})[k],d.trials.map((r,i)=>['F'+r.first+' · '+(i+1),r[k]])],
 ignition:(d,k='2.265625')=>['Visible ring centerline · directed view · %',d.variants.map((r,i)=>[ringLabels[i],100*r.frames.find(f=>f.frame===+k).directed])],
 glow:(d,k='2.265625',threshold='8')=>{
  const row=d.directed.find(r=>r.frame===+k)
  return ['Changed pixels · directed view · '+threshold+' levels',['original','peak','late'].map((v,i)=>[ringLabels[i],row[v+(threshold==='32'?'32':'')]])]
 },
 handoff:d=>['Longest callback gap · ms',d.trials.map((r,i)=>[[{authored:'Wrist',peak:'By 6.2',late:'By 8'}[r.mode],i+1].join(' · '),r.peakGapMS])],
 spark:primeBars,later:primeBars,
 feedback:d=>['Distinct first presentation times out of 13',d.trials.map((r,i)=>['Run '+(i+1),r.uniqueFirstTimes])],
 rigfit:d=>['Samples with crossings out of 589',[['Head',d.headHits],['Neck',d.crossingSamples]]],
 mark:(d,k='totalPixels')=>[({totalPixels:'Changed pixels across 17 views · 3 levels',strongPixels:'Changed pixels across 17 views · 12 levels',peakPixels:'Largest single change · pixels'})[k],d.groups.map(r=>[(r.probe==='low'?'Low ':'Shot ')+({ankle:'ankle',constrained:'patch',depth:'depth'})[r.mode],r[k]])],
 slew:(d,k='worstOffsetP95')=>[({worstOffsetP95:'Worst 95th percentile offset · ms',maxStepError:'Maximum step error · ms',held:'Polls without advance',backward:'Backward steps'})[k],d.trials.map(r=>[typeof r.mode==='number'?r.mode*100+'%':r.mode==='limited'?'50%':r.mode,r[k]])],
 grounding:(d,k='0')=>[k==='speed'?'Mean speed relative to ankle · m/s':'Misses beyond 10 mm · supported samples',d.variants.map((v,i)=>[['Ankle','Sole','Smoothed','Bounded','Constrained'][i],k==='speed'?v.meanSpeedMps:v.lights[+k].missesBeyond10MM])],
 continuity:(d,k='firstMotionMS')=>[({zeroMS:'First frame zero',firstMotionMS:'First changed image',holdMS:'Opening hold',readyMS:'Initial preparation'})[k]+' · ms',d.trials.map((r,i)=>[['Delay','Buffer','Stagger A','Stagger B'][i],r[k]])],
 pull:d=>['Last sample below 1 mm · frame',[['Thumb marker',d.marker.lastBelow1],['Surfaces',d.surface.lastBelow1],['Wider mask',d.expanded.lastBelow1]]],
 shared:d=>['Exported change at crown · mm',d.looks.map(r=>[r.name,r.exportedMM])],
 response:(d,k='holdMS')=>[({zeroMS:'First captured frame zero',holdMS:'Frame zero hold',firstMotionMS:'First changed image',peakGapMS:'Longest callback interval'})[k]+' · ms',d.trials.map((r,i)=>['Run '+(i+1),r[k]])],
 size:(d,k='meanNewCoveragePx2')=>[({meanNewCoveragePx2:'Mean added coverage · square pixels',peakVisiblePx2:'Peak visible area · square pixels',visibleCount:'Visible poses out of 146'})[k],['front','rear','near'].map((key,i)=>[['Directed','Rear 5×','Aimed 5×'][i],d.views[key][k]])],
 timestamps:(d,k='initial')=>['Median clock offset · ms',d.runs.map((r,i)=>[r.hint+' '+(i<2?'A':'B'),r[k].lag.p50])],
 sole:d=>['Support poses over 10 mm below the nominal plane',['Start','Mid','Final'].flatMap(k=>['left','right'].map(side=>[k+' '+side,d.groups[k][side].belowMinus10MM]))],
 filaments:swapArea,waist:swapArea,
 perspective:d=>['Peak outline change at 150° · square pixels',d.filter(r=>r.yaw===150).map(r=>[r.radius+' mm',r.stats.silhouettePx2.maximum])],
 housing:d=>['Conservative retention margin · micrometers',d.conservativeRetentionMM.map((v,i)=>[i?'Rail':'Enamel',v*1000])],
 offscreen:(d,k='firstSubmitMS')=>[({firstSubmitMS:'Play to frame zero submission',queueMS:'Play to event handler',hudMS:'Play to second callback',peakGapMS:'Longest host callback gap',peakSubmitGapMS:'Longest submission gap'})[k]+' · ms',d.trials.map((r,i)=>['Run '+(i+1),r[k]])],
 tempo:(d,k='medianSum')=>[({medianSum:'Median sum of pixel changes over 24 intervals',medianPeak:'Median peak · pixels',worstPeak:'Largest orbit peak · pixels',directed:'Directed peak · pixels',medianCut:'Median motion across cut · pixels'})[k],d.cuts.flatMap(c=>c.modes.slice(k==='medianCut'?0:1).map(m=>[c.cut+' '+m.name,k==='directed'?m.directed.peak:m[k]]))],
 pivot:d=>['Poses outside pivot range · collar',d.collar.tests.map((t,i)=>[(i?'Tilt ':'Normal ')+Number(t.halfAngleDeg.toFixed(3))+'°',t.misses])],
 profile:d=>['Peak change in projected outline · mm²',d.trials.map(t=>[t.radius+' mm',t.standard.silhouettePeakMM2])],
 sleeve:d=>['Local dimensions · mm',[['Travel',d.localStrokeMM],['Min overlap',d.overlapLocalMM[0]],['Max overlap',d.overlapLocalMM[1]],['Bore gap',d.minBoreGapLocalMM]]],
 falloff:d=>['Maximum edge length change · %',d.trials.map(r=>[r.radiusMM?r.radiusMM+' mm':'Tip only',r.edgePercent])],
 route09:d=>['Poses with connector crossings',[['Taper',d.original.frames.length],['Split',d.split.frames.length],['Shell',d.alternate.frames.length]]],
 nape:d=>['Nearby samples with contact',[['Original',d.source.samples],['Adjusted',d.trial.samples]]],
 scenebc:d=>['Portrait pixels changing by 32 or more',d.trials.map(t=>[t.name,t.portrait32])],
 stalls:d=>['First observed run · wall time in ms',d.runs.find(r=>r.profiled).frames.map(f=>['Frame '+f.frame,f.wallMS])],
 delayed:d=>['Frame 2 · wall time in ms',d.runs.map((r,i)=>[r.mode+' '+(i+1),r.frames[1].wallMS])],
 seams09:d=>['Median reduction in swap area · %',d.groups.filter(g=>g.step<1).map(g=>['Frame '+g.f,g.held.medianReduction])],
 wrap:d=>['Median reduction in swap area · %',d.groups.filter(g=>g.step<1).map(g=>[g.f+(g.guard?' protected':' plain'),g.held.medianReduction])],
 half:d=>['Pixels differing by at least 32 levels · 1080p',d.rows.map(r=>[r.mode+' '+r.frame,r.changed32])],
 midplay:d=>['Time from Play to first frame submission · ms',d.trials.flatMap((r,i)=>[['Queue '+(i+1),r.queueMS],['Handler '+(i+1),r.handlerToSubmitMS]])],
 resident:d=>['Actor texture storage · MiB',d.stages.filter(r=>['load','156','300','360','dispose'].includes(r.phase)).map(r=>[({load:'Poster',dispose:'Disposed'})[r.phase]||'Frame '+r.frame,r.leadBytes/2**20])],
 poster:(d,k='peakGapMS')=>[({peakGapMS:'Longest playback gap · ms',overBudget:'Gaps longer than one film frame',prepMS:'Preparation after poster · ms',readyMS:'Time to poster · ms',peakPrimeMS:'Longest preparation draw · ms'})[k],d.runs.map((r,i)=>[[ 'Original A','Prepared A','Interrupted','Prepared B','Original B'][i],r[k]])],
 transfer09:d=>['Maximum seam gap · mm',d.modes.map((r,i)=>[['Original','Nearest','Alternate'][i],r.seamMM.peak])],
 guides:d=>['Poses with crossings · 789 tested',[['Foot before',d.connectorBefore.length],['Foot after',d.connectorAfter.length],['New contacts',d.addedFrames.length]]],
 blocks:(d,k='memory')=>k==='memory'?['Full mip chains · MiB',[['RGBA8',d.rgbaBytes/2**20],['BC7',d.bc7Bytes/2**20]]]:k==='download'?['File size · MB',[['JPEG',d.jpeg/1e6],['KTX2',d.ktx2/1e6]]]:['99th percentile normal error · degrees',d.maps.map(r=>['Image '+r.image,r.angle.p99])],
 arc:d=>['Poses with crossings · curved connector',[['Original grid ('+d.requestedPoses+')',d.requestedHits.length],['Extra probes ('+d.intermediatePoses+')',d.intermediateHits.length]]],
 clocks:d=>['Median GPU time with effects · monitored sessions · ms',[false,true].map(w=>{
  const sorted=d.runs.filter(r=>r.monitored&&r.warm===w).flatMap(r=>r.groups.map(g=>g.onMS)).sort((a,b)=>a-b)
  return [w?'Extended warm-up':'Short warm-up',(sorted[5]+sorted[6])/2]
 })],
 preload:d=>['Longest first-play gap · ms',d.runs.map((r,i)=>[(i+1)+' · '+r.mode,r.cold.peakMS])],
 neutral:d=>['Largest seam gap · mm',d.modes.map((r,i)=>[['Original','Head only','Neighbor'][i],r.seamMM])],
 gpu09:(d,index=3,effect='on')=>['Median GPU time per scene render · ms',[...d.forward,...d.reverse].map((run,i)=>[(run.name==='original'?'Original':'Closer')+(i%2?' second':' first'),run.groups[index][effect].gpuMS.median])],
 taper:d=>['Poses with connector crossings · 685 tested',[['Original',d.baseline.poses],['Taper',d.taper.poses]]],
 turn:d=>['Turn from frame 36 to 54 · degrees',[['Camera',Math.abs(d.cameraDelta[2].cameraAzimuthDelta)],...d.cameraDelta[2].yawDelta.map((v,i)=>[['Pelvis','Chest','Head'][i],Math.abs(v)])]],
 sustain:d=>['Longest gap with full-body camera · ms',d.filter(r=>r.mode.startsWith('fit-')).map(r=>[(r.build==='original'?'Original':'Closer')+(r.mode.endsWith('1')?' first':' replay'),r.full.max])],
 prime:d=>['Longest playback gap · ms',d.map((r,i)=>[(i+1)+(r.poses.length?' prepared':' control'),r.max])],
 framing:d=>['Median front height · % of image',d.summary.map((r,i)=>[i?'Closer':'Original',r.medianHeight])],
 seat:d=>['Half frames with primary crossings',['baseline','rear','calm'].map(k=>[k,d.cases.half[k].contacts[2]])],
 portrait:d=>['Views with an eye pixel change of 8 levels or more',['shot','portrait'].map(k=>[k+' (of '+d.rows.filter(r=>r.mode===k).length+')',d.rows.filter(r=>r.mode===k&&r.eye.changed).length])],
 rates:d=>['Median track lag by playback speed · ms',d.runs.find(r=>r.variant==='review').rates.map(r=>[r.rate+'×',Math.abs(r.medianMS)])],
 sound09:d=>['Absolute median offset during orbit · ms',d.runs.filter(r=>!r.blocked).map(r=>[r.variant,Math.abs(r.phases.orbit.medianMS)])],
 modules:d=>['Downloaded GLBs · MB',Object.entries(d.files).map(([k,r])=>[k,r.bytes/1e6])],
 prop:d=>['Peak grip error · mm',d.variants.map((r,i)=>[['Whole frame','Quarter','Eighth','Adaptive','Blender'][i],r.peakGripMM])],
 actor:d=>['Poses with actor crossings',[['Original feathers',d.baseline.primaries.poses],['Revised feathers',d.changed.primaries.poses],['Connectors',d.connectors.poses]]],
 carrier:d=>['Peak vertex error · mm',[['On keys',d.keys.peakVertexMM],['Between keys',d.between.peakVertexMM]]],
 decoded:d=>['Strand and body pairs across 37 samples',d.runs.filter(r=>['authored','trial'].includes(r.name)).map(r=>[r.revision+' '+r.name,r.body])],
 threads:d=>['GPU median · ms on changed frames',d.passes.map((r,i)=>[(r.mode?'Trial ':'Original ')+(i+1),r.medianMS])],
 socket:d=>['Maximum outline shift · mm',['Front','Diagonal','Profile'].map((k,i)=>[k,d.maxEdgeShiftMM[i]])],
 refit:d=>['Palm error at the catch · mm',['naive','aligned','fitted','contact'].map((k,i)=>[['By name','Rest axes','Wrist target','Grip target'][i],d.rows.find(r=>r.frame===15)[k].palm])],
 morph:d=>['Peak error between keys · mm',d.runs.map((r,i)=>[['Whole frame','Quarter','Eighth'][i],r.independentOffsetMM])],
 strength:d=>['Poses with body contact across 13 strengths',[['Original',d.before],['Weighted lift',d.after]]],
 fraction:d=>['Peak error · millidegrees',[['Original',d.peakDegrees.quarterSamples*1000],['Half frame',d.peakDegrees.halfBake*1000],['Quarter frame',d.peakDegrees.quarterBake*1000]]],
 filament:d=>['Affected poses near frame 259',[['Original',d.single.affectedBefore],['Selective lift',d.single.affectedAfter]]],
 spacing:d=>['Poses with crossings',d.full.map(r=>[r.spacing+' mm',r.contacts])],
 retry:d=>['Playback denials in 750 ms',d.runs.map(r=>[r.variant,r.deniedInWindow])],
 take:d=>['Peak local rotation error · millionths of a degree',d.curves.map(r=>[r.channel,Math.max(...r.peakDegrees)*1e6])],
 edge:d=>['Interior contrast · raised rear view',['Native','Warm','Copper'].map((k,i)=>[k,d.rows[2].detail[i]])],
 layers:d=>['Poses with bank crossings',['original','narrow','wide'].map(k=>[k,d[k].bankContactFrames])],
 preference:d=>['Autoplay denials before interaction',d.runs.map(r=>[r.variant,r.deniedInWindow])],
 sweep:d=>plots.combined(d),
 hinge:d=>['Visible rear segment midpoints · frame 169',['original','stagger'].map(k=>[k,d[k].rearViews.find(r=>r.frame===169).visible[0]])],
 combined:d=>['95th percentile interval · ms',d.runs.map(({trace,candidate},i)=>{
  const times=trace.slice(1).map((r,j)=>r[0]-trace[j][0]).sort((a,b)=>a-b)
  return [(candidate?'Trial ':'Original ')+(i+1),times[Math.ceil(.95*times.length)-1]]
 })],
 subhair:d=>['New contacts at quarter-frame sampling',[['Strict',d.strict.added],['Corrected',d.corrected.added]]],
 mute:d=>['Rejected play calls in 650 ms',d.runs.map(r=>[r.variant,r.denied])],
 delivery:d=>['Standalone build · MB',[['Original',d.packs[0].sourceBytes/1e6],...d.packs.map(p=>['Method '+p.method,p.candidateBytes/1e6])]],
 quathair:d=>['New hair contacts · pair-frames',[['Old strict',d.oldStrict.introduced],['Fitted',d.fitted.introduced],['Strict',d.strict.introduced]]],
 turnlight:d=>['Weak wing samples · 135°',['Original','Broad rim','Revised'].map((n,i)=>[n,d.rows.find(r=>r.yaw===135).weak[i]])],
 rim:d=>['Weak wing samples · frame 170 · 180°',[['Original',d.rows[0].wing.original],['Rim',d.rows[0].wing.rim]]],
 edit:d=>['Changed frames before transfer',[['Blender',d.changedFrames],['Browser',d.webChangedFrames]]],
 lens:d=>['Changed camera frames',d.samples.map(r=>[(r.edited?'Trial ':'Base ')+r.yaw+'°',r.fov.filter(v=>Math.abs(v-28)>1e-5).length])],
 clearance:d=>['Samples with touching cuff pairs',['authored','hold','release'].map(k=>[k,d[k].cuffPairs.filter(n=>n>0).length])],
 drag:d=>['Captured pointer moves',d.runs.map(r=>[r.input,r.passes.flatMap(p=>p.moves).filter(m=>m[5]).length])],
 contrast:d=>['Weakest views · low-contrast edges with effects (%)',d.rows.map(r=>['F'+r.frame+' / '+r.yaw+'°',100*r.on.weak/r.on.samples]).sort((a,b)=>b[1]-a[1]).slice(0,5)],
 revision:d=>['Opening gap at frame 1 · mm',['r06','r07'].map(k=>[k,d[k].gapMm[1]])],
 mount:d=>['Tip acceleration near 15.5 · m/s²',['baked','live','fixedWrist','keyedWrist'].map(k=>[k,d[k].halfFrameAccelerationMps2])],
 hairfit:d=>['New triangle-pair contacts',[['75% gain',d.uniform75.introduced],['Fitted',d.fitted.introduced],['No new pairs',d.noNewPairs.introduced]]],
 studio:d=>['Median distance difference · % torso span',d.slice(1).map(r=>[r.name,r.medianPct])],
 hair:d=>['Additional triangle-pair contacts',[['Original',d.original.pairFrames],['75% gain',d.reduced75Percent.pairFrames],['Local',d.local15mm.pairFrames]]],
 blade:d=>['Samples below reference plane',['original','clamp','lifted'].map(k=>[k,d[k].belowPlane])],
 wind:d=>['Peak pixels changed',['hair','scarf','pleats','restored'].map(k=>[k,Math.max(...d.rows.map(r=>r[k][0]))])],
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
 if(id==='layerseek'){
  const data=await (await fetch('layerseek/result.json')).json()
  if(host.dataset.study!==id)return
  const panel=document.createElement('section')
  panel.className='clearance'
  panel.innerHTML=`<label>Obstacle offset <select aria-label="Obstacle offset"></select> mm</label>
   <output role="status"></output><p>Misses are sampled crossings that both endpoints missed. Unresolved windows need another check.</p>`
  const select=panel.querySelector('select')
  for(const trial of data.cases)select.add(new Option(trial.offset,trial.offset))
  host.append(panel)
  function draw(){
   const trial=data.cases.find(v=>v.offset===+select.value)
   panel.querySelector('output').textContent='Peak midpoint checks per window · collar '+trial.collar.peakCalls+' / shoulder '+trial.shoulder.peakCalls
   while(host.lastChild!==panel)host.lastChild.remove()
   bars(host,...plots[id](data,trial.offset))
  }
  select.onchange=draw
  draw()
  return
 }
 if(id==='tapstudy'){
  const data=await (await fetch('tapstudy/result.json')).json()
  if(host.dataset.study!==id)return
  const panel=document.createElement('section')
  panel.className='clearance'
  panel.innerHTML=`<strong>How soon can you tap Play?</strong>
   <label>Drag distance <select aria-label="Drag distance"><option>4</option><option>36</option><option selected>96</option></select> px</label>
   <output></output><p>Each wait includes eight taps on isolated controls. The wait starts after release. <a href="./touchfix/">Try the revised controls</a></p>`
  const select=panel.querySelector('select')
  host.append(panel)
  function draw(){
   const rows=data.tapGrid.filter(r=>r[0]===+select.value)
   panel.querySelector('output').textContent=rows.reduce((n,r)=>n+r[3]-r[2],0)+' missed taps out of 32'
   while(host.lastChild!==panel)host.lastChild.remove()
   bars(host,'Clicks received out of eight',rows.map(([px,ms,ok])=>[ms+' ms',ok]))
  }
  select.onchange=draw
  draw()
  return
 }
 if(id==='assembly'){
  const data=await (await fetch('assembly/result.json')).json()
  if(host.dataset.study!==id)return
  const panel=document.createElement('section')
  panel.className='clearance'
  panel.innerHTML=`<strong>Which edits change this view?</strong>
   <label>Captured view <select aria-label="Captured view"></select></label>
   <output></output><p>Count a pixel when any RGB channel changes by more than ten levels. Edits can overlap. The last bar counts changes outside all four regions.</p>`
  const select=panel.querySelector('select')
  data.cases.forEach(({frame,yaw,portrait},i)=>select.add(new Option(frame+' · '+(portrait?'Portrait':yaw?yaw+'°':i===15?'Return':'Directed'),i)))
  host.append(panel)
  function draw(){
   const c=data.cases[select.selectedIndex]
   panel.querySelector('output').textContent='Frame '+c.frame+' · '+c.outside+' outside'
   while(host.lastChild!==panel)host.lastChild.remove()
   bars(host,'Changed pixels',['Sky','Elbow','Gaze','Jaw','Combined','Outside'].map((label,i)=>[label,[...c.individual,c.combined,c.outside][i]]))
  }
  select.onchange=draw
  select.value='8'
  draw()
  return
 }
 if(id==='chinshape'){
  const rows=await (await fetch('chinshape/trace.json')).json()
  if(host.dataset.study!==id)return
  const panel=document.createElement('section')
  panel.className='clearance worn'
  panel.innerHTML=`<strong>Peak strain through the head turn</strong>
   <svg viewBox="0 0 360 100" role="img" aria-label="Original and trial 30 peak strain over 360 frames"></svg>
   <input type="range" aria-label="Jaw frame" min="0" max="1440" value="1140">
   <aside><span>0</span><span>360</span></aside><output></output>
   <div class="jumps"><input type="button" value="Frame 49"><input type="button" value="Frame 285"></div>
   <p>Orange tracks the original and aqua tracks trial 30. Compare all four fits on the same set of edges. The bar scale follows the largest value at the selected frame.</p>`
  host.append(panel)
  const [seek,first,last]=panel.querySelectorAll('input')
  const line=(name,color)=>'<polyline fill="none" stroke="'+color+'" stroke-width="1.5" points="'+rows.find(t=>t.name===name).poses.filter((_,i)=>i%4===0).map((r,i)=>i+','+(97-r.peakPct*.3)).join(' ')+'"/>'
  const chart=line('original','#ffad73')+line('trial30','#70e8dc')
  const labels={original:'Original',con25:'Local fit',trial30:'Trial 30',trial100:'Trial 100'}
  function draw(){
   const f=seek.value/4
   panel.querySelector('svg').innerHTML=chart+'<path d="M'+f+' 0v99" stroke="#fff"/>'
   panel.querySelector('output').textContent='Frame '+f
   while(host.lastChild!==panel)host.lastChild.remove()
   bars(host,'Peak absolute strain · %',rows.map(t=>[labels[t.name],t.poses[seek.value].peakPct]))
  }
  first.onclick=()=>{seek.value=196;draw()}
  last.onclick=()=>{seek.value=1140;draw()}
  seek.oninput=draw
  draw()
  return
 }
 if(id==='travel'||id==='chinfit'){
  const panel=document.createElement('section')
  panel.className='clearance'
  function refresh(caption,values){
   while(host.lastChild!==panel)host.lastChild.remove()
   bars(host,caption,values)
  }
  if(id==='travel'){
   const d=await (await fetch('travel/result.json')).json()
   if(host.dataset.study!==id)return
   panel.innerHTML=`<form class="timing"><label>Actor pose<select aria-label="Actor pose"></select></label><label>Camera<select aria-label="Camera pose"></select></label></form>
   <output></output><p>Hold the camera at 36 and change the pose. Then hold the pose at 36 and advance the camera. Both bars use projected width at 1280 × 720.</p>`
   const [actor,camera]=panel.querySelectorAll('select')
   for(const field of [actor,camera])d.frames.forEach((f,i)=>field.add(new Option('Frame '+f,i)))
   actor.value=camera.value='2'
   host.append(panel)
   function show(){
    const value=k=>d[k].grid[actor.value][camera.value][0]
    panel.querySelector('output').textContent='Head '+value('head').toFixed(1)+' px · Glove '+value('glove').toFixed(1)+' px'
    refresh('Projected width · px',[['Head',value('head')],['Glove',value('glove')]])
   }
   panel.addEventListener('input',show)
   show()
  }else{
   const {default:{samples}}=await import('./chinfit/samples.mjs')
   if(host.dataset.study!==id)return
   panel.innerHTML=`<form class="timing"><label>Weight trial<select aria-label="Weight trial"><option value="3">25 point limit</option><option value="2">12 point limit</option><option value="1">Open</option></select></label></form>
    <svg viewBox="0 0 360 99" role="img" aria-label="Peak strain across 513 edges through the movie"></svg>
    <input type="range" aria-label="Chin frame" min="0" max="1440" value="196">
    <aside><span>0</span><span>360</span></aside><output></output>
    <div class="jumps"><input type="button" value="Frame 49"><input type="button" value="Frame 285"></div>
    <p>Orange shows the original. Aqua shows the trial. The plot follows the most stretched or compressed edge in the wider region. The four chin edges can tell a different story.</p>`
   panel.classList.add('worn')
   host.append(panel)
   const [choice,seek,first,last]=panel.querySelectorAll('select,input')
   const line=(data,color)=>'<polyline fill="none" stroke="'+color+'" stroke-width="1.5" points="'+data.filter((_,i)=>i%4===0).map((r,i)=>i+','+(97-r[0]*.3)).join(' ')+'"/>'
   function show(){
    const original=samples[0][0],trial=samples[choice.value][0]
    const frame=seek.value/4,a=original[seek.value],b=trial[seek.value]
    panel.querySelector('svg').innerHTML=line(original,'#ffad73')+line(trial,'#70e8dc')+'<path d="M'+frame+' 0v99" stroke="#fff"/>'
    panel.querySelector('output').textContent='Frame '+frame+' · Peak movement '+b[2].toFixed(2)+' mm'
    refresh('Worst absolute strain · %',[['Original',a[0]],['Trial',b[0]],['Chin before',a[1]],['Chin after',b[1]]])
   }
   first.onclick=()=>{seek.value=196;show()}
   last.onclick=()=>{seek.value=1140;show()}
   panel.addEventListener('input',show)
   show()
  }
  return
 }
 if(id==='surround'){
  const {rows}=await (await fetch('./surround/trace.json')).json()
  if(host.dataset.study!==id)return
  const panel=document.createElement('section')
  panel.className='clearance'
  panel.innerHTML=`<strong>Heart light intensity</strong>
   <p>Orange follows the original lamp. Aqua keeps the lamp fixed as the camera turns. Both versions keep the fade on the surrounding effects.</p>
   <svg viewBox="0 0 320 114" role="img" aria-label="Lamp intensity over one orbit"></svg>
   <aside><span>Front</span><span>Rear</span><span>Front</span></aside>
   <output aria-live="polite"></output>
   <label>Camera angle<input type="range" aria-label="Lamp angle" min="0" max="360" step="5" value="180"></label>
   <label>Film frame<input type="range" aria-label="Lamp frame" min="279" max="340" value="310"></label>
   <p>The scale stays fixed across frames. Compare the <a href="#heart">rear image measurements</a> after shading and exposure.</p>`
  host.append(panel)
  const [angle,frame]=panel.querySelectorAll('input')
  const peak=Math.max(...rows.flatMap(r=>r.angles.map(a=>Math.max(a.fixed,a.intensity))))
  const x=yaw=>4+yaw*312/360,y=n=>108-100*n/peak
  function update(){
   const row=rows[frame.value-279],sample=row.angles[angle.value/5]
   const line=(key,color,w)=>'<polyline fill="none" stroke="'+color+'" stroke-width="'+w+'" points="'+row.angles.map(a=>x(a.yaw)+','+y(a[key])).join(' ')+'"/>'
   panel.querySelector('svg').innerHTML='<path stroke="#637085" d="M4 8V108H316"/>'+line('fixed','#70e8dc',5)+line('intensity','#ffad73',2)+'<path stroke="#fff" d="M'+x(sample.yaw)+' 4v105"/><circle fill="#ffad73" stroke="#111" cx="'+x(sample.yaw)+'" cy="'+y(sample.intensity)+'" r="4"/>'
   panel.querySelector('output').textContent='Frame '+row.frame+' · '+sample.yaw+'° · Original '+sample.intensity.toFixed(3)+' · Fixed '+sample.fixed.toFixed(3)
   while(host.lastChild!==panel)host.lastChild.remove()
   bars(host,'Selected angle',[['Original',sample.intensity],['Fixed',sample.fixed]])
  }
  panel.addEventListener('input',update)
  update()
  return
 }
 if(id==='eyeview'){
  const {floor,margin,run}=await import('./eyeview/test.mjs')
  if(host.dataset.study===id)orbitMap(host,floor,margin,run())
  return
 }
 if(id==='eyetrack'||id==='lids'){
  const {default:data}=await import('./'+id+'/samples.mjs')
  if(host.dataset.study===id)eyePanel(host,id,data)
  return
 }
 if(id==='arcfix'){
  const {default:series}=await import('./arcfix/samples.mjs')
  if(host.dataset.study===id)armChart(host,series)
  return
 }
 if(id==='worn'){
  const data=await (await fetch('worn/result.json')).json()
  if(host.dataset.study===id)wornChart(host,data)
  return
 }
 if(id==='blind'){
  const {default:{rows}}=await import('./blind/samples.mjs')
  if(host.dataset.study!==id)return
  const controls=document.createElement('section')
  controls.className='clearance'
  controls.innerHTML=`<form class="timing">
   <label>Switch<select aria-label="Switch"><option value="101">101 · Mid</option><option value="155">155 · Wings</option><option value="298">298 · Final</option></select></label>
   <label>Elevation<select aria-label="Elevation"><option value="20">20°</option><option value="0">0°</option></select></label>
   </form><strong></strong><svg role="img" viewBox="0 0 320 100" aria-label="Outline change from 16 angles. Each full column represents 20 percent."></svg>
   <input aria-label="View angle" type="range" min="0" max="15" step="1" value="7">
   <aside><span>0°</span><span>337.5°</span></aside>
   <input type="button" value="Largest change">
   <p>Each column shows a 22.5° step around the actor. The scale runs from 0 to 20%. Compare the switch with the next 1/16 frame at the same angle.</p>`
  const [frame,tilt]=controls.querySelectorAll('select')
  const seek=controls.querySelector('input')
  const reset=controls.querySelector('input[type=button]')
  const change=v=>100*(v[2]+v[3])/(v[0]+v[1]-v[4])
  function refresh(peak){
   const group=rows.filter(r=>r[0]===+frame.value&&r[1]===+tilt.value).sort((a,b)=>a[2]-b[2])
   const pct=group.map(r=>change(r[3]))
   if(peak)seek.value=pct.indexOf(Math.max(...pct))
   const i=+seek.value,angle=group[i][2]+'°'
   seek.setAttribute('aria-valuetext',angle)
   controls.querySelector('strong').textContent='Yaw '+angle+' · outline change'
   controls.querySelector('svg').innerHTML=pct.map((v,j)=>'<rect x="'+(20*j+2)+'" y="'+(99-4.9*v)+'" width="16" height="'+(4.9*v)+'" fill="'+(j===i?'#ffb079':'#798ea7')+'"/>').join('')
   if(!controls.isConnected)host.append(controls)
   while(host.lastChild!==controls)host.lastChild.remove()
   bars(host,'Changed area · %',[['Switch',pct[i]],['Next',change(group[i][4])]])
  }
  frame.onchange=tilt.onchange=reset.onclick=()=>refresh(true)
  seek.oninput=()=>refresh(false)
  refresh(true)
  return
 }
 if(id==='reopen'){
  const [summary,trace]=await Promise.all(['result','fine'].map(file=>fetch('reopen/'+file+'.json').then(r=>r.json())))
  if(host.dataset.study!==id)return
  clearance(host,trace.rows)
  bars(host,...plots[id](summary))
  return
 }
 const data=await (await fetch(id+'/result.json')).json()
 if(host.dataset.study!==id)return
 if(['gpu09','poster','blocks','tempo','offscreen','response','size','timestamps','grounding','continuity','glow','ignition','mark','slew','spark','later','fullprime','start','bend','pose','skin09','exposed','wearvis','deptharm','finalarm','affview','bakearm','bakeview','offarm'].includes(id)){
  const controls=document.createElement('form')
  controls.className='timing'
  controls.onsubmit=e=>e.preventDefault()
  const menu=(label,options,initial)=>{
   const field=document.createElement('label'),select=document.createElement('select')
   select.setAttribute('aria-label',label)
   field.append(label,select)
   for(const [key,value] of options)select.add(new Option(value,key))
   select.value=initial
   controls.append(field)
   return select
  }
  const primeMetrics=[['peakGapMS','Callback gap'],['restoreMS','Preparation'],['openingSamples','Contact samples'],['keyToFirstMS','First return']]
  const metrics={
   offarm:[['worldMM','World position'],['surfaceNdc','Surface projection'],['shadowNdc','Shadow projection']],
   bakeview:[['peakGapMS','Callback gap'],['gpuMedianMS','GPU median'],['gpuPeakMS','GPU peak'],['cpuMedianMS','CPU median']],
   affview:[['directed','Directed shot'],['tight','Elbow close-up']],
   bakearm:[['errorMM','Vertex error'],['new','New crossings'],['newOpposed','Opposed faces']],
   wearvis:[['severeDirectedPct','Directed shot'],['severeMeanPct','Orbit mean'],['severeAnyPct','Any angle'],['worstDirectedPct','Worst edge']],
   finalarm:[['new','New crossings'],['removed','Removed crossings'],['negative','New opposed faces'],['highest','Peak strain'],['peakMM','Displacement']],
   deptharm:[['medianMM','Median length'],['peakMM','Peak total'],['longestMM','Longest segment'],['large','Long segments']],
   bend:[['frame7Pct','Frame 7'],['peakP95Pct','Worst pose'],['handDriftMM','Hand drift']],
   pose:[['addedSamples','New crossings'],['higherStrain','Worse strain'],['peakAfter','Peak strain']],
   exposed:[['severeVisibleAnyPct','Any angle'],['severeVisibleMeanPct','Average view'],['severeLocalAnyPct','Elbow only']],
   skin09:[['elbowMM','Elbow'],['handMM','Hand'],['bodyMM','Body'],['meanMM','Body mean']],
   start:[['peakGapMS','Longest gap'],['prepMS','Preparation'],['firstMotionMS','First change'],['lateCount','Late intervals']],
   fullprime:[['prepMS','Preparation'],['firstPlayMS','First return'],['peakGapMS','Full clip'],['openingPeakMS','Opening']],
   glow:id==='glow'?data.directed.map(r=>[r.frame,r.frame===2.265625?'Release · 2.266':'Frame '+r.frame]):null,
   ignition:id==='ignition'?data.variants[0].frames.map(r=>[r.frame,r.frame===2.265625?'Release · 2.266':'Frame '+r.frame]):null,
   spark:primeMetrics,later:primeMetrics,
   mark:[['totalPixels','All frames'],['strongPixels','Stronger changes'],['peakPixels','Peak area']],
   slew:[['worstOffsetP95','Clock offset'],['maxStepError','Step error'],['held','Holds'],['backward','Reversals']],
   grounding:[['0','Key light'],['1','Rim light'],['2','Grazing light'],['speed','Motion']],
   continuity:[['firstMotionMS','First motion'],['zeroMS','Frame zero'],['holdMS','Hold duration'],['readyMS','Preparation']],
   timestamps:[['initial','Before pause'],['resumed','After resume']],
   size:[['meanNewCoveragePx2','Added coverage'],['peakVisiblePx2','Peak area'],['visibleCount','Visible poses']],
   response:[['holdMS','Hold duration'],['zeroMS','Frame zero'],['firstMotionMS','First motion'],['peakGapMS','Callback gap']],
   tempo:[['medianSum','Total change'],['medianPeak','Typical peak'],['worstPeak','Largest peak'],['directed','Directed camera'],['medianCut','At the cut']],
   offscreen:[['firstSubmitMS','Frame zero'],['queueMS','Input queue'],['hudMS','Second callback'],['peakGapMS','Host gap'],['peakSubmitGapMS','Submission gap']],
   poster:[['peakGapMS','Playback gap'],['overBudget','Late frames'],['readyMS','Poster ready'],['prepMS','Preparation time'],['peakPrimeMS','Longest draw']],
   blocks:[['memory','GPU storage'],['download','Download'],['error','Normal error']]
  }[id]
  const ring=id==='glow'||id==='ignition'
  const view=metrics?menu(ring?'Sample':'Compare',metrics,ring?'2.265625':metrics[0][0]):menu('Camera and frame',data.forward[0].groups.map(({point:p},i)=>[i,(p.fit?'Full body':'Directed')+' · '+p.frame]),'3')
  const threshold=id==='glow'?menu('RGB threshold',[['8','8 levels'],['32','32 levels']],'8'):null
  const effects=metrics?null:menu('Effects',[['on','On'],['off','Off']],'on')
  host.append(controls)
  const refresh=()=>{
   while(host.lastChild!==controls)host.lastChild.remove()
   bars(host,...(metrics?plots[id](data,view.value,threshold?.value):plots[id](data,+view.value,effects.value)))
   const summary=document.createElement('small')
   summary.setAttribute('role','status')
   summary.textContent=id==='offarm'?'Frame 299. The patch applies seven positions before skinning. Projection errors use millionths of normalized device coordinates.':id==='bakeview'?'Three warm pairs at 1080p. Each pass covers frames 296–304 and includes 20 completed GPU queries. Callback gaps do not measure monitor dwell.':id==='affview'?'Compare each frame with the original at 1080p. The strongest repeat noise was eight levels.':id==='bakearm'?'The tighter fit uses four morph targets. At 17 keys a new crossing appears. The 33-key version passed the sampled checks.':id==='wearvis'?'Edges changing length by 50% or more are weighted by rest length. Worst edge uses three sample points.':id==='finalarm'?'At ×1 the six weights move by ten percentage points each. Counts include repeated occurrences across poses.':id==='deptharm'?'A smaller median can hide a larger overlap in the directed shot. At 298 the revised weights introduced 9.10 mm of crossings.':id==='pose'?'Fit uses the eight deepest whole frames. Lock protects vertices involved in crossings at eighth frames. ×32 samples every 1/32 frame.':id==='bend'?'DQ blends rotations and translations using dual quaternions. Local DQ fades out over the elbow patch.':id==='skin09'?'Differences from the original viewer at 11 poses. A larger change does not imply an improvement.':id==='exposed'?'Any angle counts a surface once if it appeared from at least one direction. Elbow only ignores blockers beyond 90 mm.':id==='start'?'Each pair compares frame 2 alone with frames 2, 66, 156 and 300. Both schedules wait for the GPU and a fresh clock.':id==='fullprime'?'Each run starts with frame 2 or 14, then prepares 66, 156 and 300 on the original viewer.':ring?'Wrist follows the original anchor. The other two start at contact and return to the wrist by frame 6.2 or 8.':id==='mark'?'Shot uses the directed camera. Low uses an oblique view near the feet.':id==='slew'?'Percentages limit correction relative to elapsed time. Resume allows a forward jump after the pause.':id==='spark'?'Hidden draws frame 2 without the ring. Ring draws it with the effect. Each run uses a fresh profile.':id==='later'?'F2 and F14 prepare one pose. Both prepares the two poses in order. Each number identifies the run.':id==='continuity'?'Time from Play, except for preparation. The two staggered runs used the same settings.':id==='grounding'?'The contact patch is an experimental addition to the stage.':id==='timestamps'?'Recorded in muted Chrome. Use the silent test below for your own device.':id==='size'?'Close views use fivefold zoom. Coverage excludes stage effects.':id==='response'?'Browser captures show film pixels. Display scanout timing remains unknown.':id==='tempo'?(view.value==='medianCut'?'These counts include all motion across the last half frame.':'Changes are measured relative to the same scene without the extra strips.'):id==='offscreen'?'Callbacks and submitted frames do not establish when the display changed.':id==='poster'?'The interrupted run started after one of four poses. A and B are separate runs.':id==='blocks'?'GPU storage includes every mip level. Download compares the packaged maps before embedding.':'The first two rows show the original viewer opening first. The last two reverse the order.'
   host.append(summary)
  }
  controls.onchange=refresh
  refresh()
 }else{
  bars(host,...plots[id](data))
  if(id==='guardarm'){
   const note=document.createElement('small')
   note.textContent='A is frame 297.999. B is frame 297.99999. The gate clears morph weights only before frame 298.'
   host.append(note)
  }
 }
}
function bars(host,caption,values){
 const title=document.createElement('small');title.textContent=caption;host.append(title)
 const max=Math.max(...values.map(r=>r[1]),1e-8)
 for(const [key,n] of values){
  const row=document.createElement('div'),label=document.createElement('span'),track=document.createElement('div'),bar=document.createElement('i'),amount=document.createElement('span')
  label.textContent=key.replace(/([a-z])([A-Z])/g,'$1 $2')
  if (/^\d+(?:\.\d+)? mm$/.test(key)) label.style.textTransform='none'
  amount.textContent=n.toLocaleString('en-US',{maximumFractionDigits: n<0.01?6:n<1?3:2})
  bar.style.width=(n/max*100)+'%'
  track.append(bar);row.append(label,track,amount);host.append(row)
 }
}

function clearance(host,rows){
 const wrap=document.createElement('section')
 wrap.className='clearance'
 wrap.innerHTML=`<strong>Neck clearance · mm</strong>
 <svg viewBox="0 0 300 110" role="img" aria-label="The gap narrows from frame 53 to 54 and opens again by 55.">
  <path fill="none" stroke="#657084" d="M6 8H294M6 96H294"/>
  <polyline fill="none" stroke="#ffab79" stroke-width="2"/>
  <line y1="6" y2="102" stroke="#e2edf8" stroke-dasharray="3 3"/>
  <circle r="4" fill="white" stroke="#763c20"/>
 </svg>
 <input type="range" min="0" step="1" aria-label="Neck sample">
 <aside><span>53</span><span>54</span><span>55</span></aside>
 <output></output>
 <input type="button" value="Closest gap">
 <p>Each step moves 1/128 of a frame. The vertical scale spans 0.183 to 0.196 mm. Extra digits distinguish nearby samples.</p>`
 const $=s=>wrap.querySelector(s),range=$('input')
 const low=rows.reduce((a,b,i)=>b.clearanceMM<rows[a].clearanceMM?i:a,0)
 range.max=rows.length-1
 const points=rows.map(({frame,clearanceMM})=>[6+144*(frame-53),96-88*(clearanceMM-.183)/.013])
 $('polyline').setAttribute('points',points.join(' '))
 function show(){
  const i=+range.value,[x,y]=points[i]
  for(const a of ['x1','x2'])$('line').setAttribute(a,x)
  $('circle').setAttribute('cx',x)
  $('circle').setAttribute('cy',y)
  const label='Frame '+rows[i].frame+' · '+rows[i].clearanceMM.toFixed(6)+' mm'
  $('output').textContent=label
  range.setAttribute('aria-valuetext',label)
 }
 range.oninput=show
 const reset=$('input[type=button]')
 reset.onclick=()=>{range.value=low;show()}
 reset.click()
 host.append(wrap)
}

function wornChart(host,{rows,looks}){
 const panel=document.createElement('section')
 panel.className='clearance worn'
 panel.innerHTML=`<strong>Left elbow · edge strain</strong>
 <p>Scrub the shot or jump to the highest body strain in each look.</p>
 <div class="jumps" role="group" aria-label="Peak body strain"></div>
 <svg role="img" aria-label="Body strain over the movie. Highest at frame 291. Scale from zero to seventy percent." viewBox="0 0 380 132">
  <path d="M10 10H370M10 60H370M10 110H370" fill="none" stroke="#657084"/>
  <g></g>
  <line y1="7" y2="111" stroke="white" stroke-dasharray="3 3"/>
  <circle r="4" fill="#fff" stroke="#653313"/>
  <g fill="#ced7e5" font-size="14"><text x="10" y="129">0</text><text x="111" y="129">101</text><text x="308" y="129">298</text><text x="370" y="129" text-anchor="end">360</text></g>
 </svg>
 <input type="range" min="0" max="${rows.length-1}" aria-label="Movie sample">
 <output></output><small></small>`
 const $=s=>panel.querySelector(s),range=$('input')
 const y=v=>110-v*100/70
 for(const [name,look] of Object.entries(looks)){
  const jump=document.createElement('input')
  jump.type='button'
  jump.value=name+' · '+look.bodyP95.frame
  jump.onclick=()=>{range.value=rows.findIndex(r=>r[0]===look.bodyP95.frame);show()}
  $('.jumps').append(jump)
  const line=document.createElementNS('http://www.w3.org/2000/svg','polyline')
  line.setAttribute('points',rows.filter(r=>r[1]===name).map(r=>[10+r[0],y(r[9])]).join(' '))
  line.setAttribute('stroke','#ffae75')
  line.setAttribute('fill','none')
  line.setAttribute('stroke-width','2')
  $('g').append(line)
 }
 host.append(panel)
 const note=document.createElement('p')
 note.style.cssText='color:#c5ceda;font-size:14px'
 note.textContent='The line shows body strain on a 0–70% scale. At each sample, 95% of measured edges changed length by this percentage or less. The combined value includes the extra elbow piece in Start.'
 function show(){
  const [frame,look,wings,pooled,,,,,,body,,opposed]=rows[+range.value]
  const x=10+frame
  for(const attr of ['x1','x2'])$('line').setAttribute(attr,x)
  $('circle').setAttribute('cx',x)
  $('circle').setAttribute('cy',y(body))
  const label=look+' · frame '+frame+(wings?' · wings':'')
  $('output').textContent=label
  range.setAttribute('aria-valuetext',label)
  $('small').textContent=opposed+' body faces with opposing normals'
  while(host.lastChild!==panel)host.lastChild.remove()
  bars(host,'Absolute length change · p95 (%)',[['Body',body],['Combined',pooled]])
  host.append(note)
 }
 range.oninput=show
 range.value=rows.findIndex(r=>r[0]===291)
 show()
}

function armChart(host,series){
 const panel=document.createElement('section')
 panel.className='clearance'
 panel.innerHTML=`<form class="timing">
  <label>Compare<select aria-label="Compare">
   <option value="strain">Edge strain</option>
   <option value="area">Area growth</option>
   <option value="move">Movement</option>
   <option value="overlap">Intersection length</option>
  </select></label></form>
  <small class="extent"></small>
  <svg viewBox="0 0 380 135" role="img" aria-label="Two frames of elbow motion. Measurements below track the slider.">
   <path fill="none" stroke="#657084" d="M10 12H370M10 62H370M10 112H370"/>
   <g></g><line y1="8" y2="115" stroke="white" stroke-dasharray="3 3"/>
   <g fill="#d0d9e4" font-size="14"><text x="10" y="132">298</text><text x="190" y="132" text-anchor="middle">299</text><text x="370" y="132" text-anchor="end">300</text></g>
  </svg>
  <input type="range" min="0" max="512" step="1" value="0" aria-label="Fold sample">
  <output></output>`
 const $=s=>panel.querySelector(s),seek=$('input'),menu=$('select')
 const modes={
  strain:['Length change · p95 (%)',60,(r,base)=>r[base?8:9],'95% of the 84 edges changed length by this percentage or less.'],
  area:['Largest area increase · %',100,(r,base)=>base?0:(r[7]-1)*100,'Each triangle is compared with the original at the same pose. The tighter fit limits growth around the fold.'],
  move:['Largest shift · mm',3,(r,base)=>base?0:r[12],'Both corrections fade to zero by frame 300. The hand stays fixed.'],
  overlap:['Combined crossing length · mm',15,(r,base)=>r[base?1:2],'The three curves nearly coincide. Existing intersections remain. Neither correction increased the total at any sample.']
 }
 const labels=['Original','Strong','Tight'],colors=['#b5c3da','#ffad73','#70e8dc']
 const note=document.createElement('p')
 note.style.cssText='color:#c5ceda;font-size:14px'
 const sets=[series.protected,series.protected,series.revised]
 host.append(panel)
 function draw(){
  const [title,limit,read,description]=modes[menu.value]
  const [bottom,top]=menu.value==='strain'?[46,56]:[0,limit]
  panel.querySelector('.extent').textContent='Line chart · '+bottom+'–'+top+({strain:'%',area:'%',move:' mm',overlap:' mm'})[menu.value]
  $('g').replaceChildren()
  sets.forEach((rows,j)=>{
   const line=document.createElementNS('http://www.w3.org/2000/svg','polyline')
   line.setAttribute('points',rows.map((r,i)=>[10+360*i/512,112-100*(read(r,j===0)-bottom)/(top-bottom)]).join(' '))
   line.setAttribute('fill','none')
   line.setAttribute('stroke-width','2.5')
   line.setAttribute('stroke',colors[j])
   if(j!==2)line.setAttribute('stroke-dasharray',j?'6 3':'2 3')
   $('g').append(line)
  })
  note.textContent=description
  show()
 }
 function show(){
  const i=+seek.value,[title,limit,read]=modes[menu.value]
  const frame='Frame '+(298+i/256)
  seek.setAttribute('aria-valuetext',frame)
  $('output').textContent=frame
  for(const a of ['x1','x2'])$('line').setAttribute(a,10+360*i/512)
  while(host.lastChild!==panel)host.lastChild.remove()
  bars(host,title,sets.map((rows,j)=>[labels[j],read(rows[i],j===0)]))
  host.querySelectorAll(':scope>div').forEach((row,j)=>{
   row.firstChild.style.color=colors[j]
   row.querySelector('i').style.background=colors[j]
   row.querySelector('i').style.width=(100*read(sets[j][i],j===0)/(menu.value==="strain"?100:limit))+'%'
  })
  host.append(note)
 }
 menu.onchange=draw
 seek.oninput=show
 draw()
}

function eyePanel(host,id,{rows,counts}){
 const panel=document.createElement('section')
 panel.className='clearance'
 const frames=[...new Set(rows.map(r=>r[0]))]
 const cues=id==='eyetrack'
 panel.innerHTML=cues?
  '<strong></strong><input type="range" aria-label="Glance frame" min="216" max="232" value="229"><aside><span>Frame 27</span><span>29</span></aside><p>Move by eighths of a frame. Compare the distance to the smooth cue with the distance traveled since the preceding sample.</p>':
  '<form class="timing"><label>Pose<select aria-label="Pose">'+frames.map(f=>'<option value="'+f+'">Frame '+f+'</option>').join('')+'</select></label><label>Yaw<select aria-label="Yaw"><option value="-30">−30°</option><option value="0">0°</option><option value="30">+30°</option></select></label></form><strong></strong><p>Each bar counts visible samples as a percentage of that pupil. The full portrait includes the fringe and strands.</p>'
 const [pose,yaw]=panel.querySelectorAll('input,select')
 if(!cues){pose.value=10;yaw.value=30}
 function paint(){
  while(host.lastChild&&host.lastChild!==panel)host.lastChild.remove()
  if(!panel.isConnected)host.append(panel)
  const title=panel.querySelector('strong')
  if(cues){
   const r=rows[+pose.value]
   title.textContent='Frame '+r[0]
   bars(host,'Distance from cue · mm',[['Linear',r[1]],['Cubic',r[2]]])
   bars(host,'Step · mm',[['Linear',r[5]],['Cubic',r[6]]])
  }else{
   const [,,a,b]=rows.find(r=>r[0]===+pose.value&&r[1]===+yaw.value)
   title.textContent='Right pupil · '+b[0]+' of '+counts[0][0]+' visible in portrait'
   for(const i of [0,3])bars(host,(i?'Left':'Right')+' pupil · visible %',[['Eyes only',100*a[i]/counts.flat()[i]],['Full portrait',100*b[i]/counts.flat()[i]]])
  }
 }
 panel.addEventListener('input',paint)
 paint()
}

function orbitMap(host,floor,margin,result){
 const panel=document.createElement('section')
 panel.className='clearance'
 panel.innerHTML=`<strong>Pupil visibility across nine open poses</strong>
  <p>Brighter cells expose more of both pupils. Select a direction on the map or use the sliders. The top row looks down from +30°.</p>
  <svg viewBox="0 0 432 104" role="img" aria-label="Head-relative orbit. Brightest views cluster near the center." style="cursor:crosshair"></svg>
  <aside><span>−180°</span><span>Front</span><span>+175°</span></aside>
  <output aria-live="polite"></output>
  <label>Yaw<input aria-label="Head yaw" type="range" min="-180" max="175" step="5" value="0"></label>
  <label>Elevation<input aria-label="Head elevation" type="range" min="-30" max="30" step="5" value="0"></label>
  <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px"><input type="button" value="Front"><input type="button" value="Test offset"></div>
  <p>The white box covers ±10° in both directions. The minimum counts the less exposed pupil across all sampled poses. The <a href="#island">perspective test</a> showed more balanced pupils straight ahead in both rendered poses.</p>`
 host.append(panel)
 const svg=panel.querySelector('svg')
 const [yaw,pitch,front,offset]=panel.querySelectorAll('input')
 const pct=n=>(100*n).toFixed(1)+'%'
 svg.innerHTML=floor.map((v,i)=>'<rect x="'+i%72*6+'" y="'+(12-Math.floor(i/72))*8+'" width="6" height="8" fill="rgb('+[25+70*v,40+207*v,62+164*v].map(Math.round).join(',')+')"/>').join('')+
  '<g fill="none" stroke="white" stroke-width="2.5" style="filter:drop-shadow(0px 1px 1px #081a26)"><rect width="30" height="40"/><rect width="30" height="40"/><circle r="4" stroke="#070b14" fill="#ffae75"/></g>'
 const [box,wrap,dot]=svg.querySelector('g').children
 function draw(){
  const col=36+yaw.value/5,row=6+pitch.value/5,i=72*row+col,x=col*6+3,y=(12-row)*8+4
  dot.setAttribute('cx',x);dot.setAttribute('cy',y)
  const m=margin(i)
  for(const [el,shift] of [[box,0],[wrap,x<216?432:-432]]){
   el.setAttribute('x',x-15+shift);el.setAttribute('y',y-20)
   el.style.display=m===null?'none':''
  }
  panel.querySelector('output').textContent='Yaw '+yaw.value+'° · Elevation '+pitch.value+'° · Here '+pct(floor[i])+' · '+(m===null?'Window extends beyond grid':'Window minimum '+pct(m))
 }
 function select(a,e){yaw.value=a;pitch.value=e;draw()}
 front.onclick=()=>select(0,0)
 offset.onclick=()=>select(result.best.yaw,result.best.pitch)
 svg.onclick=e=>{
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  select((Math.floor(p.x/6)-36)*5,(6-Math.floor(p.y/8))*5)
 }
 panel.addEventListener('input',draw)
 draw()
 bars(host,...plots.eyeview(result))
}

import data from './samples.mjs'
export function run(){
 const {trace,late,adapter}=data
 const all=trace.views.flatMap(v=>v.taps)
 const missing=all.filter(t=>!t.clicked)
 const has=(t,name)=>t.events.some(e=>e[0]===name&&e[1]==='play'&&e[2])
 const delivered=missing.filter(t=>has(t,'pointerdown')&&has(t,'pointerup')&&has(t,'touchend')).length
 const tapGrid=[4,36,96].flatMap(distance=>[0,90,160,320].map(delay=>{
  const taps=all.filter(t=>t.distance===distance&&t.delay===delay)
  return [distance,delay,taps.filter(t=>t.clicked).length,taps.length]
 }))
 const seeks=trace.views.flatMap(v=>v.seeks)
 const short=seeks.filter(s=>s.offset<=12)
 const later=late.views.flatMap(v=>v.taps)
 const trial=adapter.views.flatMap(v=>v.taps)
 const actionCount=t=>t.events.filter(e=>e[0]==='action').length
 const keyboard=adapter.views.reduce((sum,v)=>sum+v.keyboard.filter(e=>e[0]==='action').length,0)
 const summary={taps:all.length,missing:missing.length,delivered,short:short.length,unchanged:short.filter(s=>s.end===298).length,lateMissing:later.filter(t=>!t.clicked).length,actions:trial.filter(t=>actionCount(t)===1).length,keyboard}
 if(summary.missing!==40||delivered!==40||summary.unchanged!==72||summary.lateMissing!==8||summary.actions!==24||keyboard!==8)throw Error('Evidence mismatch')
 const seeksByView=adapter.views.map(v=>[...v.size,v.kind,v.seeks.map(s=>[s.offset,s.end])])
 return {summary,tapGrid,seeksByView,trace,late,adapter}
}

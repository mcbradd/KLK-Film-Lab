import {createReader} from './reader.mjs'
import {clipAt,clips,span,end} from './test.mjs'
const el=id=>document.getElementById(id)
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d')
const slider=el('time'), output=document.querySelector('output'), play=el('play')
const project=(p,i)=>[672+p[i]*.843+p[i+2]*.22,320-p[i+1]*.68+p[i+2]*.165]
function paint(pose,control){
  ctx.clearRect(0,0,1344,640)
  ctx.lineWidth=2
  ctx.strokeStyle='#1a3444'
  for(let x=32;x<=1344;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,640);ctx.stroke()}
  for(let y=0;y<=640;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1344,y);ctx.stroke()}
  for(let i=0;i<64;i++){
    const j=i*6
    const l=48+(pose[j+2]+pose[j+5])/20
    ctx.fillStyle='hsl(184 72% '+l+'%)'
    ctx.strokeStyle='#112a35'
    ctx.beginPath()
    for(const k of [j,j+3,j+9,j+6])ctx.lineTo(...project(pose,k))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  for(const [p,color,dash] of [[pose,'#ccfcff',[]],[control,'#ffad70',[14,8]]]){
    for(const edge of [0,3]){
      ctx.strokeStyle=color
      ctx.lineWidth=dash.length?5:3
      ctx.setLineDash(dash)
      ctx.beginPath()
      for(let j=edge;j<p.length;j+=6)ctx.lineTo(...project(p,j))
      ctx.stroke()
    }
  }
  ctx.setLineDash([])
}
let handle=null, target=slider.valueAsNumber
const reader=createReader(({time,index,pose,control,error,miss})=>{
  paint(pose,control)
  output.value=time.toFixed(4)+' / 48'
  el('exact').textContent=error.toFixed(3)+' mm'
  el('miss').textContent=miss.toFixed(3)+' mm'
  const stats=reader.status()
  el('readout').textContent='Clip '+(index+1)+' of 6 · '+stats.accepted+' decoded and used · '+stats.discarded+' discarded'
},()=>{pause();el('readout').textContent='The worker could not load. Reload to retry.'})
function seek(t){
  slider.value=t
  target=slider.valueAsNumber
  reader.seek(target)
}
function pause(){
  cancelAnimationFrame(handle)
  handle=null
  play.textContent='Play'
}
play.onclick=()=>{
  if(handle!==null) return pause()
  if(target>=end) seek(0)
  const start=performance.now(), anchor=target
  play.textContent='Pause'
  const tick=stamp=>{
    seek(Math.min(end,anchor+Math.max(0,stamp-start)*.004))
    if(target>=end)pause()
    else handle=requestAnimationFrame(tick)
  }
  handle=requestAnimationFrame(tick)
}
slider.oninput=()=>{pause();seek(slider.valueAsNumber)}
el('join').onclick=()=>{pause();seek(span-1/16)}
el('step').onclick=()=>{pause();seek(Math.min(end,target+1/16))}
el('replace').onclick=()=>{
  pause()
  const held=target
  seek(((clipAt(held)+3)%clips)*span+.5)
  seek(held)
  // The discarded reply arrives after the held pose was drawn.
  function refresh(){
    const s=reader.status()
    if(s.loading) requestAnimationFrame(refresh)
    else if(target===held) seek(held)
  }
  requestAnimationFrame(refresh)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('pagehide',e=>{if(!e.persisted)reader.close()})
seek(target)

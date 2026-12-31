(()=>{
 const play=document.querySelector('#play'),seek=document.querySelector('#seek')
 let tap=null
 const clear=()=>{tap=null}
 document.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||!play.contains(e.target)||play.disabled)return clear()
  tap=e.touches[0]
 },{capture:true,passive:true})
 function track(e){
  if(!tap)return
  const p=Array.from(e.changedTouches).find(t=>t.identifier===tap.identifier)
  if(!p||Math.hypot(p.clientX-tap.clientX,p.clientY-tap.clientY)>10)clear()
  return p
 }
 play.addEventListener('touchmove',track,{passive:true})
 play.addEventListener('touchcancel',clear)
 play.addEventListener('touchend',e=>{
  const p=track(e),valid=tap&&!e.touches.length&&play.contains(document.elementFromPoint(p.clientX,p.clientY))
  clear()
  if(!e.cancelable)return
  e.preventDefault()
  if(valid)play.click()
 },{passive:false})
 let id=null
 function update(e){
  const r=seek.getBoundingClientRect()
  const frame=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left-6)/(r.width-12)))*Number(seek.max))
  if(frame===seek.valueAsNumber)return
  seek.valueAsNumber=frame
  seek.dispatchEvent(new Event('input',{bubbles:true}))
 }
 seek.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
 seek.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||!e.isPrimary)return
  id=e.pointerId
  seek.setPointerCapture(id)
  update(e)
 })
 seek.addEventListener('pointermove',e=>{if(e.pointerId===id)update(e)})
 seek.addEventListener('pointerup',e=>{
  if(e.pointerId!==id)return
  id=null
  update(e)
  seek.dispatchEvent(new Event('change',{bubbles:true}))
 })
 for(const name of ['pointercancel','lostpointercapture'])seek.addEventListener(name,e=>{
  if(e.pointerId===id)id=null
 })
})()

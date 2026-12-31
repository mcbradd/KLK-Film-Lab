import {lessons,byId} from './lessons.js'
const $=s=>document.querySelector(s)
const glyphs={
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',
 cube:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 book:'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14',
 left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',arrow:'M3 12h17m-7-7 7 7-7 7',
 out:'M5 19 19 5M6 5h13v13',down:'M5 9l7 7 7-7',
 home:'M8 3H4v4m12-4h4v4M4 17v4h4m12-4v4h-4M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 expand:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',contract:'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5',
 reset:'M3 4v6h6M3.6 10A8.5 8.5 0 1 1 5 18',
 bulb:'M9 18h6m-5 3h4m-5-6c0-2-3.5-3-3.5-7a6.5 6.5 0 1 1 13 0c0 4-3.5 5-3.5 7',
 orbit:'M9 5a10 6 0 1 0 6 0M9 2v6L5 5zm3 7v10m-3-3 3 3 3-3',
 play:'M6 4v16l14-8Z',pause:'M6 4h4v16H6Zm8 0h4v16h-4Z',
 check:'m4 12 5 5L20 6'
}
function icon(name){
  return '<svg viewBox="0 0 24 24" fill="'+(['pause','play'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>'
}
for(const i of document.querySelectorAll('[data-icon]'))i.outerHTML=icon(i.dataset.icon)
const canvas=$('#model'),rail=$('#rail'),scroll=$('#time'),slider=$('#value'),pic=$('#poster')
// A stationary angle dial stays behind the object as a reference for orbit.
const dial=$('#dial')
function ticks() {
  const spoke=Array.from({length:120},(_,i)=>
    '<path transform="rotate('+3*i+')" d="M0 -229V-'+(i%10?i%5?226:222:216)+'"/>').join('')
  dial.innerHTML='<svg viewBox="-250 -250 500 500" fill="none" stroke="currentColor" stroke-width=".8"><circle r="235"/><circle r="212" stroke-width=".4"/>'+spoke+'</svg>'
}
ticks()
const saved=new Map()
let studio,lesson,model,state,token=0,previousTime,playing=false,failed=false
let pending=0
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const currentId=()=>byId.has(location.hash.slice(6))?location.hash.slice(6):'light'
const isOn=()=>lesson?.id==='lens'?state.value>=.5:state.value>0
for(const item of lessons){
  const a=document.createElement('a')
  a.href='#play/'+item.id
  a.style.setProperty('--hue',item.accent)
  a.innerHTML='<div><img alt="" draggable="false" src="stills/'+item.id+'.webp"><span>'+icon('check')+'</span></div>'+item.title
  a.addEventListener('click',e=>{
    e.preventDefault()
    if(lesson?.id!==item.id){
      writeHistory()
      history.pushState(null,'',a.hash)
      open(item.id)
    }
    window.scrollTo(0,0)
    $('#heading').focus({preventScroll:true})
  })
  rail.append(a)
}
function railButtons(){
  $('#prev').disabled=rail.scrollLeft<2
  $('#next').disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2
}
function shift(dir){rail.scrollBy({left:dir*rail.clientWidth*.76,behavior:reduced.matches?'instant':'smooth'})}
$('#prev').onclick=()=>shift(-1)
$('#next').onclick=()=>shift(1)
rail.onscroll=railButtons
new ResizeObserver(railButtons).observe(rail)

function nameButton(button,label,glyph){
  button.title=label
  button.setAttribute('aria-label',label)
  button.innerHTML=icon(glyph)
}
function play(run){
  playing=run&&!failed&&!!model
  nameButton($('#play'),playing?'Pause motion':'Play motion',playing?'pause':'play')
  previousTime=undefined
  if(playing)render()
}
$('.jump').onclick=e=>{
  e.preventDefault()
  rail.querySelector('[aria-current]').focus({preventScroll:true})
  $('#explore').scrollIntoView({block:'start'})
}
function paintRange(input){input.style.setProperty('--fill',(input.value/input.max*100)+'%')}
function draw(now){
  pending=0
  if(!model||failed)return
  if(playing){
    if(previousTime!==undefined)state.t=(state.t+(now-previousTime)/(lesson.id==='ground'?15000:6000))%1
    previousTime=now
    render()
  }
  try{explainPose(studio.draw(state))}catch(error){fallback(error);return}
  scroll.value=Math.round(state.t*+scroll.max)
  paintRange(scroll)
  const pos=lesson.id==='ground'?'F '+scroll.value:Math.round(state.t*100)+'%'
  $('#position').textContent=pos
  scroll.setAttribute('aria-valuetext',lesson.id==='ground'?'Frame '+scroll.value:pos)
}
function render(){if(!pending)pending=requestAnimationFrame(draw)}
function explain(text){
  const status=$('#why')
  if(status.textContent!==text)status.textContent=text
}
// Use the same witnesses as the geometry. The boundary moves with time.
// Announce transitions between states only, never a stream of frame values.
function explainPose(observation){
  if(lesson.id==='grip'){
    const separated=observation.gap>1e-6
    if(!isOn()){
      explain(separated?'The copied bend misses the part. Pink lines connect the separated pads.':'This copied pose happens to fit. Play the motion to see the pads slip.')
    }else{
      explain(separated?'Out of reach. The elbow is straight and pink lines show the gap. Move the part closer.':'The pads meet. The solver adjusts the elbow to keep contact. Move the part farther away.')
    }
  }
  if(lesson.id==='hair'){
    explain(observation<0?'The pink ring marks contact with the shoulder. Lift the gold strand to clear it.':'The gold lock clears the shoulder here. Scrub to check for a pink contact ring.')
  }
  if(lesson.id==='ground'){
    const frame=Math.round(state.t*360)
    if(frame<231||frame>=267){
      explain('The skipped step is outside its visible lifetime. Jump to frame 240 to compare both methods.')
    }else if(!isOn()){
      explain('The player skipped the right step. The visited list cannot draw its missing print.')
    }else{
      explain('The clock restores the right print. It fades out at frame 267, even if the player rewinds.')
    }
  }
}
function controls(){
  const on=isOn()
  $('#on').setAttribute('aria-pressed',on)
  $('#off').setAttribute('aria-pressed',!on)
  slider.value=Math.round((lesson.option?state.option:state.value)*100)
  const v=+slider.value
  const output=lesson.id==='lens'?Math.round(32+.28*v)+' mm':v+'%'
  $('#amount').textContent=output
  slider.setAttribute('aria-valuetext',output)
  paintRange(slider)
  let why=lesson.why[+on]
  if(!lesson.option&&lesson.range&&v>0&&v<48)why={
    light:'A faint line catches the edges. Raise the light to separate the darker feathers.',
    fold:'The layers are sliding away from the pin. Check the join from the side.',
    lens:'The frame is getting tighter. Watch the mountain as you increase the focal length.',
    scarf:'The cloth barely ripples. Raise the wind to see the wave travel.',
    surface:'The pattern catches a little light. Raise the relief to bring it out.'
  }[lesson.id]||why
  if(lesson.id==='light'&&v>=94)why='Bright edges wash out the grooves. Ease the light back.'
  if(failed||!['grip','hair','ground'].includes(lesson.id))explain(why)
  if(failed)pic.src='stills/'+lesson.id+(on?'-on':'-off')+'.webp'
  render()
}
function compare(on){
  play(false)
  if(!on&&state.value)state.last=state.value
  state.value=on?(lesson.id==='light'?state.last>=.12?state.last:lesson.initial:1):0
  controls()
}
$('#off').onclick=()=>compare(false)
$('#on').onclick=()=>compare(true)
slider.oninput=()=>{play(false);state[lesson.option?'option':'value']=slider.value/100;controls()}
scroll.oninput=()=>{play(false);state.t=scroll.value/scroll.max;render()}
$('#play').onclick=()=>play(!playing)
$('#jumpStep').onclick=()=>{play(false);state.t=240/360;render()}
function turn(x,y=0){
  if(!model)return
  state.yaw+=x
  state.pitch=Math.min(1.31,Math.max(-1.24,state.pitch+y))
  $('#hint').classList.add('used')
  render()
}
$('#turnL').onclick=()=>turn(-Math.PI/6)
$('#turnR').onclick=()=>turn(Math.PI/6)
function resetView(){
  state.yaw=model.yaw;state.pitch=model.pitch;zoom(1)
  $('#hint').classList.remove('used')
  render()
}
$('#home').onclick=resetView
$('#reset').onclick=()=>{
  play(false);state.value=lesson.initial;state.last=0;state.option=0
  if(model){state.t=model.phase;resetView()}
  controls()
}
let drag
canvas.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return
  drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return
  turn((drag[0]-e.clientX)*Math.PI*1.8/canvas.clientWidth,e.pointerType==='touch'?0:(e.clientY-drag[1])*.007)
  drag=[e.clientX,e.clientY]
}
canvas.onlostpointercapture=()=>drag=null
canvas.onkeydown=e=>{
  const d={ArrowRight:[.16],ArrowLeft:[-.16],ArrowUp:[0,.13],ArrowDown:[0,-.13]}
  if(d[e.key]){e.preventDefault();turn(...d[e.key])}
  if(e.key==='Home'){e.preventDefault();resetView()}
  if(e.key===' '){e.preventDefault();play(!playing)}
}
function zoom(number){
  state.zoom=Math.min(2.4,Math.max(.7,number))
  $('#larger').disabled=state.zoom>=2.4
  $('#smaller').disabled=state.zoom<=.7
  render()
}
$('#smaller').onclick=()=>zoom(state.zoom-.25)
$('#larger').onclick=()=>zoom(state.zoom+.25)
function expand(flag){
  document.body.classList.toggle('expanded',flag)
  if(!flag&&model&&state.zoom!==1)zoom(1)
  nameButton($('#expand'),flag?'Exit expanded view':'Expand view',flag?'contract':'expand')
  if(flag)window.scrollTo(0,0)
}
$('#expand').onclick=()=>expand(!document.body.classList.contains('expanded'))
document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)})
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
new ResizeObserver(()=>{studio?.resize();render()}).observe(canvas)
function writeHistory(){
  if(!lesson||!model)return
  history.replaceState({id:lesson.id,view:{...state}},'')
}
window.addEventListener('pagehide',writeHistory)
for(const a of document.querySelectorAll('a.archive,#evidence'))a.addEventListener('click',writeHistory)
function fallback(error){
  console.warn('3D preview unavailable',error)
  failed=true;model=null;play(false)
  $('#work').className='failed'
  $('#offline').hidden=false
  $('#tuning').hidden=true
  $('#reset').hidden=true
  $('#jumpStep').hidden=true
  expand(false)
  controls()
}
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback('context lost')})
async function open(id){
  const n=++token
  play(false)
  if(lesson&&model)saved.set(lesson.id,{...state})
  model=null
  lesson=byId.get(id)
  state={value:lesson.initial,option:0,zoom:1}
  $('#work').className=failed?'failed':'loading'
  $('#work').style.setProperty('--tint',lesson.accent)
  $('#work').dataset.scene=id
  $('.archive').href='appendix.html?from='+id
  $('#hint').classList.remove('used')
  $('#heading').textContent=lesson.title
  document.title=lesson.title+' · KLK Film Lab'
  $('#ask').textContent=lesson.ask
  $('#off').textContent=lesson.modes[0]
  $('#on').textContent=lesson.modes[1]
  $('#tuning').hidden=!lesson.range||failed
  $('#jumpStep').hidden=id!=='ground'||failed
  $('label[for=value]').textContent=lesson.range||''
  $('#detail').textContent='How it works'
  $('#tip').textContent=lesson.tip
  $('#test').textContent=lesson.test
  $('#evidence').href='appendix.html?from='+id+'#'+lesson.studies[0]
  $('#evidence').innerHTML='Read the experiment '+icon('arrow')
  scroll.max=id==='ground'?360:1000
  pic.src='stills/'+id+'.webp'
  pic.alt=lesson.title+' demonstration'
  canvas.setAttribute('aria-label',lesson.title+'. Drag or use arrow keys to orbit. Space plays or pauses. Home resets the view.')
  for(const a of rail.children){
    if(a.hash==='#play/'+id){
      a.setAttribute('aria-current','page')
      const r=a.getBoundingClientRect(),b=rail.getBoundingClientRect()
      if(r.left<b.left||r.right>b.right)rail.scrollLeft+=r.left-b.left-(b.width-r.width)/2
    }else a.removeAttribute('aria-current')
  }
  controls()
  if(failed)return
  try{
    const [{createStudio},{create}]=await Promise.all([import('./studio.js'),import('./scenes/'+(lesson.file||id)+'.js')])
    if(token!==n)return
    studio??=createStudio(canvas)
    model=studio.set(create,id)
    Object.assign(state,{t:model.phase,yaw:model.yaw,pitch:model.pitch},history.state?.id===id?history.state.view:saved.get(id))
    studio.resize()
    zoom(state.zoom||1)
    controls()
    explainPose(studio.draw(state))
    $('#work').className='ready'
  }catch(error){if(token===n)fallback(error)}
}
$('#deep').onclick=e=>{
  e.preventDefault()
  expand(false)
  $('#notes').focus({preventScroll:true})
  $('#notes').scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
}
window.onpopstate=()=>{if(currentId()!==lesson.id){expand(false);open(currentId())}}
open(currentId())

import * as T from '../vendor/three.js'
import {views,sections,measure,last} from './motion.mjs'
import {model} from './model.mjs'

const $ = id => document.getElementById(id)
const stage = $('stage'), canvas = stage.querySelector('canvas')
const ctx = canvas.getContext('webgl2',{alpha:true,antialias:true})
const panes = document.querySelectorAll('.viewport')
let focus=false, frame=24, yaw=views.reset[0], pitch=views.reset[1], playing=0, handle
function pause() {
  cancelAnimationFrame(handle)
  playing = 0
  $('play').textContent = 'Play'
  $('reverse').textContent = 'Reverse'
}
function fail() {
  pause()
  stage.hidden = $('tools').hidden = $('controls').hidden = true
  $('failure').hidden = false
}
function setup() {
  const renderer = new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  renderer.autoClear = false
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,1,6000)
  const place=model(scene)
  function render() {
    const heading = yaw*Math.PI/180, elevation = pitch*Math.PI/180
    const eye=new T.Vector3(Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),Math.cos(heading)*Math.cos(elevation))
    const center=new T.Vector3(0,focus?-5:0,0)
    camera.position.copy(eye).multiplyScalar(3100).add(center)
    camera.lookAt(center)
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    const box=canvas.getBoundingClientRect()
    panes.forEach((pane,i)=>{
      const b=pane.getBoundingClientRect()
      const dims=[b.left-box.left,box.bottom-b.bottom,b.width,b.height].map(Math.round)
      renderer.setViewport(...dims)
      renderer.setScissor(...dims)
      const span=focus?Math.max(42,59*b.height/b.width):Math.max(84,120*b.height/b.width,
        2*(37*Math.cos(elevation)+Math.abs(Math.sin(elevation))*(56*Math.abs(Math.sin(heading))+16*Math.abs(Math.cos(heading)))+3))
      camera.top=span/2
      camera.bottom=-span/2
      camera.left=-span*b.width/(2*b.height)
      camera.right=-camera.left
      camera.updateProjectionMatrix()
      const p=sections(frame,i)
      place(p)
      renderer.render(scene,camera)
      const label=$(i?'second':'first')
      const {gap,split}=measure(p)
      const closed=gap===0 && split===0
      label.textContent=closed?'Seam closed':split>0?'Pads apart':'Gap remains'
      label.className=closed?'mint':'gold'
      label.dataset.gap=gap.toFixed(6)
    })
    stage.dataset.focus=String(focus)
    $('zoom').setAttribute('aria-pressed',String(focus))
    stage.dataset.frame = frame
    stage.dataset.yaw = yaw
    stage.dataset.pitch = pitch
    $('count').textContent = frame+' / '+last
    $('frame').value = frame
    for (const [id,view] of Object.entries(views)) {
      $(id).setAttribute('aria-pressed',String((!focus || id!=='reset') && yaw===view[0] && pitch===view[1]))
    }
  }
  function seek(f) {
    pause()
    frame = f
    render()
  }
  function play(direction) {
    if (playing===direction) return pause()
    if (playing) pause()
    if (direction===1 && frame===last) frame = 0
    if (direction===-1 && frame===0) frame = last
    const anchor = performance.now(), origin = frame
    playing = direction
    $(direction===1?'play':'reverse').textContent = 'Pause'
    function tick(t) {
      if (!playing) return
      const elapsed = Math.max(0,t-anchor)
      frame = Math.max(0,Math.min(last,origin+direction*Math.floor(elapsed*48/1000)/4))
      render()
      if (frame===0 && direction<0 || frame===last && direction>0) pause()
      else handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
  }
  $('play').onclick = ()=>play(1)
  $('reverse').onclick = ()=>play(-1)
  $('peak').onclick=()=>seek(24)
  $('open').onclick=()=>seek(0)
  $('frame').oninput = e=>seek(Number(e.target.value))
  $('frame').onpointerdown = pause
  $('zoom').onclick=()=>{focus=!focus;render()}
  for (const [id,view] of Object.entries(views)) {
    $(id).onclick = ()=>{
      if(id==='reset') focus=false
      ;[yaw,pitch] = view
      render()
    }
  }
  stage.onkeydown = e=>{
    if (e.key==='ArrowLeft') yaw-=10
    else if (e.key==='ArrowRight') yaw+=10
    else if (e.key==='ArrowUp') pitch=Math.min(85,pitch+10)
    else if (e.key==='ArrowDown') pitch=Math.max(-85,pitch-10)
    else if (e.key==='Home') $('reset').click()
    else if (e.key===' ') playing ? pause() : play(1)
    else return
    e.preventDefault()
    render()
  }
  let drag
  stage.onpointerdown = e=>{
    if (!e.isPrimary) return
    stage.setPointerCapture(e.pointerId)
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch}
  }
  stage.onpointermove = e=>{
    if (drag?.id!==e.pointerId) return
    yaw = drag.yaw + (e.clientX-drag.x)*360/stage.clientWidth
    pitch = Math.max(-85,Math.min(85,drag.pitch+(e.clientY-drag.y)*.3))
    render()
  }
  stage.onlostpointercapture = ()=>{drag=undefined}
  stage.addEventListener('touchmove',e=>{
    if (!drag || !e.cancelable || e.touches.length!==1) return
    const finger = e.touches[0]
    const dx = Math.abs(finger.clientX-drag.x), dy = Math.abs(finger.clientY-drag.y)
    if (Math.max(dx,dy)<4) return
    drag.horizontal ??= dx>dy
    if (drag.horizontal) e.preventDefault()
  },{passive:false})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()})
  stage.hidden = $('tools').hidden = $('controls').hidden = false
  $('failure').hidden = true
  const resize = ()=>{
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    render()
  }
  resize()
  new ResizeObserver(resize).observe(stage)
}
if(ctx) try {setup()} catch(error) {fail();console.error(error)}

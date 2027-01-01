import * as T from '../vendor/three.js'
import {pose,last} from './motion.mjs'
import {machine} from './model.mjs'

const $ = id => document.getElementById(id)
const stage = $('stage'), canvas = stage.querySelector('canvas')
const ctx = canvas.getContext('webgl2',{alpha:true,antialias:true})
const panes = document.querySelectorAll('.viewport')
const views = {front:[0,2],side:[-69,9],reset:[-19,11]}
let focus = 0, frame = 12, yaw = views.reset[0], pitch = views.reset[1], playing = 0, handle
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
  const place=machine(scene)
  function render() {
    const heading = yaw*Math.PI/180, elevation = pitch*Math.PI/180
    const eye=new T.Vector3(Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),Math.cos(heading)*Math.cos(elevation))
    const width=Number($('width').value)
    const raw=pose(frame,width,'clamp'), fixed=pose(frame,width,'biased')
    const center=focus ? new T.Vector3(focus*width/2,130,50) : new T.Vector3(0,500,35)
    camera.position.copy(eye).multiplyScalar(3100).add(center)
    camera.lookAt(center)
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    const box=canvas.getBoundingClientRect()
    // Keep the stage corners in view during a high orbit, independent of playback.
    const depth=(width/2+141)*Math.abs(Math.sin(heading))+305*Math.abs(Math.cos(heading))
    const height=Math.max(1340,2*(565*Math.cos(elevation)+depth*Math.sin(elevation)+25))
    const breadth=Math.max(1020,width+448)
    panes.forEach((pane,i)=>{
      const b=pane.getBoundingClientRect()
      const dims=[b.left-box.left,box.bottom-b.bottom,b.width,b.height].map(Math.round)
      renderer.setViewport(...dims)
      renderer.setScissor(...dims)
      const span=focus?Math.max(490,545*b.height/b.width):Math.max(height,breadth*b.height/b.width)
      camera.top=span/2
      camera.bottom=-span/2
      camera.left=-span*b.width/(2*b.height)
      camera.right=-camera.left
      camera.updateProjectionMatrix()
      const p=i?fixed:raw
      place(p,width)
      renderer.render(scene,camera)
      const label=$(i?'second':'first')
      const [left,right]=p.legs
      const atFoot=focus===-1?left:right
      const lifting=leg=>leg.lift>1e-7
      const lifted=lifting(left)||lifting(right)
      label.textContent=focus
        ? lifting(atFoot)?'Boot lifts':'Boot planted'
        : lifted?(lifting(left)&&lifting(right)?'Both boots lift':'One boot lifts'):'Both boots planted'
      label.className=(focus?lifting(atFoot):lifted)?'gold':'mint'
      label.dataset.rigLift=Math.max(left.lift,right.lift).toFixed(6)
      label.dataset.lift=focus?atFoot.lift.toFixed(6):label.dataset.rigLift
      label.dataset.drop=p.drop.toFixed(6)
    })
    stage.dataset.focus=focus
    $('feet').setAttribute('aria-pressed',String(Boolean(focus)))
    stage.dataset.frame = frame
    stage.dataset.yaw = yaw
    stage.dataset.pitch = pitch
    $('count').textContent = frame+' / '+last
    $('frame').value = frame
    for (const [id,view] of Object.entries(views)) {
      $(id).setAttribute('aria-pressed',String(!focus && yaw===view[0] && pitch===view[1]))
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
  $('peak').onclick = ()=>seek(focus===1?36:12)
  $('frame').oninput = e=>seek(Number(e.target.value))
  $('frame').onpointerdown = pause
  $('width').onchange = render
  $('feet').onclick = ()=>{
    // Stay with one boot through a full pass. Avoid flipping sides at the midpoint.
    focus = focus ? 0 : frame<=24 ? -1 : 1
    ;[yaw,pitch]=views.reset
    render()
  }
  for (const [id,view] of Object.entries(views)) {
    $(id).onclick = ()=>{
      focus=0
      ;[yaw,pitch] = view
      render()
    }
  }
  stage.onkeydown = e=>{
    if (e.key==='ArrowLeft') yaw-=10
    else if (e.key==='ArrowRight') yaw+=10
    else if (e.key==='ArrowUp') pitch=Math.min(85,pitch+10)
    else if (e.key==='ArrowDown') pitch=Math.max(1,pitch-10)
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
    pitch = Math.max(1,Math.min(85,drag.pitch+(e.clientY-drag.y)*.3))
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

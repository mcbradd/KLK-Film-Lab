import * as T from '../vendor/three.js'
const views={reset:[-8,7],front:[0,0],side:[38,10]}, last=100
import {makeTrack,methods,width} from './motion.mjs'
import {model} from './model.mjs'

const $ = id => document.getElementById(id)
const stage = $('stage'), canvas = stage.querySelector('canvas')
const ctx = canvas.getContext('webgl2',{alpha:true,antialias:true})
const panes = document.querySelectorAll('.viewport')
let frame=50, yaw=views.reset[0], pitch=views.reset[1], playing=0, handle
function pause() {
  cancelAnimationFrame(handle)
  playing = 0
  $('play').textContent = 'Play'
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
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,1,30)
  const ribbon=model(scene)
  let track=makeTrack(180)
  const key=new T.DirectionalLight(0xfff1dc,2.8)
  key.position.set(-3,5,6)
  const rim=new T.DirectionalLight(0xcdeaff,2.3)
  rim.position.set(3,3,-4)
  scene.add(key,rim,new T.HemisphereLight(0xfff7eb,0x8f9ab6,1.5))
  function render() {
    const heading = yaw*Math.PI/180, elevation = pitch*Math.PI/180
    const eye=new T.Vector3(Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),Math.cos(heading)*Math.cos(elevation))
    const center=new T.Vector3(0,0,0)
    camera.position.copy(eye).multiplyScalar(10).add(center)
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
      const span=Math.max(3.56,2.25*b.height/b.width)
      camera.top=span/2
      camera.bottom=-span/2
      camera.left=-span*b.width/(2*b.height)
      camera.right=-camera.left
      camera.updateProjectionMatrix()
      const ratio=100*ribbon.update(track,frame/last,methods[i])/width
      renderer.render(scene,camera)
      const label=$(['first','second','third'][i])
      label.textContent=ratio.toFixed(1)+'% width'
      label.className=['gold','mint','blue'][i]
      label.dataset.width=ratio.toFixed(5)
    })
    $('adaptive').textContent=track.times.length+' keys'
    stage.dataset.frame = frame
    stage.dataset.yaw = yaw
    stage.dataset.pitch = pitch
    $('count').textContent = frame.toFixed(1)+'%'
    $('frame').value = frame
    for (const [id,view] of Object.entries(views)) {
      $(id).setAttribute('aria-pressed',String(yaw===view[0] && pitch===view[1]))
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
    $('play').textContent = 'Pause'
    function tick(t) {
      if (!playing) return
      const elapsed = Math.max(0,t-anchor)
      frame = Math.min(last,origin+elapsed*last/4000)
      render()
      if(frame===last)pause()
      else handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
  }
  $('play').onclick = ()=>play(1)
  $('half').onclick=()=>seek(50)
  $('spin').onchange=()=>{track=makeTrack(parseInt($('spin').value));seek(frame)}
  $('dip').onclick=()=>{
    const i=Math.floor((track.times.length-1)/2)
    seek(50*(track.times[i]+track.times[i+1]))
  }
  $('start').onclick=()=>seek(0)
  $('frame').oninput = e=>seek(Number(e.target.value))
  $('frame').onpointerdown = pause
  for (const [id,view] of Object.entries(views)) {
    $(id).onclick = ()=>{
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

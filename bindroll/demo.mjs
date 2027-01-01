import * as T from '../vendor/three.js'
import {pose,end,upper,lower} from './arm.mjs'

const $=id=>document.getElementById(id)
const stage=$('stage'),canvas=document.querySelector('canvas')
const frame=$('frame'),roll=$('roll')
const ctx=canvas.getContext('webgl2',{antialias:true,alpha:true})
function fallback(){
  $('still').src='./held.webp'
  $('fallback').hidden=false
  stage.hidden=true
  document.querySelector('.controls').hidden=true
  $('hint').hidden=true
}
if(!ctx)fallback()
else mount()

function mount(){
  const renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  const camera=new T.OrthographicCamera(-340,340,240,-240,1,3000)
  // Fit the entire motion at a given camera angle, so changing pose or
  // roll never moves the camera. A 10° sampling interval leaves under
  // 1 mm of sagitta on the wrist arc, inside the 62 mm padding.
  const sweep=[new T.Vector3()]
  for(let f=0;f<=end;f++){
    sweep.push(pose(f).original.elbow)
    for(let r=0;r<=90;r+=10)sweep.push(pose(f,r).copy.wrist)
  }
  const bounds=new T.Box3()
  function fit(yaw){
    const a=(yaw+24)*Math.PI/180
    camera.position.set(1200*Math.sin(a),365,1200*Math.cos(a))
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    bounds.makeEmpty()
    for(const point of sweep)bounds.expandByPoint(point.clone().applyMatrix4(camera.matrixWorldInverse))
    bounds.expandByScalar(62)
  }
  const up=new T.Vector3(0,1,0)
  const paint=(color,shine=65)=>new T.MeshPhongMaterial({color,shininess:shine,specular:0x646464})
  const flat=color=>new T.MeshBasicMaterial({color})
  const gold=paint(0xc7904d),brass=paint(0xffd498),steel=paint(0x38495d),dark=paint(0x132031)
  const sphere=new T.SphereGeometry(1,36,24),bar=new T.CylinderGeometry(1,1,1,40)
  function mesh(parent,geometry,material,at,size){
    const obj=new T.Mesh(geometry,material)
    parent.add(obj)
    obj.position.set(...at)
    obj.scale.set(...size)
    return obj
  }
  function collar(group,material,r,h,y){
    return mesh(group,bar,material,[0,y,0],[r,h,r])
  }
  function link(scene,color,length){
    const group=new T.Group()
    scene.add(group)
    collar(group,steel,14,length-20,0)
    collar(group,color,23,length-136,0)
    for(const s of [-1,1]){
      collar(group,gold,24,9,s*(length/2-70))
      collar(group,brass,21,7,s*(length/2-62))
      collar(group,dark,23.5,4,s*(length/2-83))
      collar(group,brass,16,18,s*(length/2-48))
    }
    return (a,b)=>{
      group.position.addVectors(a,b).multiplyScalar(.5)
      group.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
    }
  }
  function bearing(scene,material,r){
    const group=new T.Group()
    scene.add(group)
    collar(group,dark,r,38,0)
    for(const s of [-1,1]){
      collar(group,gold,r,6,20*s)
      collar(group,material,r*.81,5,24*s)
      collar(group,dark,r*.5,5,27*s)
      collar(group,brass,r*.34,6,29*s)
      collar(group,steel,r*.13,7,30*s)
    }
    return group
  }
  function rig(id,color){
    const scene=new T.Scene()
    scene.add(new T.HemisphereLight(0xe9f4ff,0x657698,1.45))
    for(const [a,b,c,w,t] of [[-2,4,2,2.25,0xffead5],[2,3,-2,2.5,0xcce5ff],[1,-2,1,.6,0xb9ddff]]){
      const light=new T.DirectionalLight(t,w)
      light.position.set(a,b,c)
      scene.add(light)
    }
    const enamel=paint(color,36)
    const shoulder=bearing(scene,steel,37),elbow=bearing(scene,enamel,39)
    for(const s of [-1,1]){
      collar(elbow,brass,10,22,s*42)
      collar(elbow,gold,12,5,s*53)
    }
    const wrist=mesh(scene,sphere,enamel,[0,0,0],[26,26,26])
    const top=link(scene,enamel,upper),bottom=link(scene,enamel,lower)
    const white=flat(0xfff9de)
    const ring=mesh(scene,new T.TorusGeometry(39,3.5,10,80),white,[0,0,0],[1,1,1])
    const dots=id==='copy'?Array.from({length:14},()=>mesh(scene,sphere,white,[0,0,0],[4,4,4])):[]
    return p=>{
      const row=p[id]
      elbow.position.copy(row.elbow)
      const pin=new T.Vector3(0,0,1).transformDirection(row.tipTransform)
      elbow.quaternion.setFromUnitVectors(up,pin)
      shoulder.quaternion.setFromUnitVectors(up,new T.Vector3(0,0,1).transformDirection(p.original.tipTransform))
      wrist.position.copy(row.wrist)
      top(shoulder.position,elbow.position)
      bottom(elbow.position,wrist.position)
      ring.position.copy(p.original.wrist)
      ring.quaternion.copy(camera.quaternion)
      dots.forEach((dot,j)=>{
        dot.visible=row.gap>70+20*j
        if(dot.visible)dot.position.lerpVectors(ring.position,wrist.position,(50+20*j)/row.gap)
      })
      renderer.render(scene,camera)
    }
  }
  const rigs=[rig('original',0xf39547),rig('copy',0xdc3021),rig('rebased',0x019d88)]
  const slots=[...document.querySelectorAll('.viewport')]
  let yaw=0,playing=false,tick=0,base=0,drag=null
  function draw(){
    const i=Number(frame.value),g=Number(roll.value)
    const p=pose(i,g)
    if(stage.dataset.yaw!==String(yaw))fit(yaw)
    const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
    const box=canvas.getBoundingClientRect()
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    rigs.forEach((drawRig,j)=>{
      const rect=slots[j].getBoundingClientRect()
      const {width:w,height:h}=rect
      const viewport=[rect.left-box.left,box.bottom-rect.bottom,w,h]
      renderer.setScissor(...viewport)
      renderer.setViewport(...viewport)
      const half=Math.max(size.y,size.x*h/w)/2
      camera.top=center.y+half
      camera.bottom=center.y-half
      camera.right=center.x+half*w/h
      camera.left=center.x-half*w/h
      camera.updateProjectionMatrix()
      drawRig(p)
    })
    $('number').value=i+' / 60'
    $('degrees').value=g+'°'
    $('bend').value=p.flex.toFixed(1)+'° bend'
    for(const k of ['copy','rebased'])$(k).value=p[k].gap<1e-6?'On target':p[k].gap<.05?'<0.1 mm off':p[k].gap.toFixed(1)+' mm off'
    $('front').setAttribute('aria-pressed',yaw===0)
    $('side').setAttribute('aria-pressed',yaw===66)
    stage.dataset.yaw=yaw
    $('hint').textContent=g===0?'At zero roll the hinges match. Raise the roll to tilt the red hinge.':
      p.flex===0?'The straight arm hides the twist. The wrist centers align even though the red hinge is tilted.':
      'The copied wrist misses the ring. The rebased wrist stays centered as the shoulder swings.'
  }
  function resize(){
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    draw()
  }
  function pause(){
    playing=false
    cancelAnimationFrame(tick)
    $('play').textContent='Play'
  }
  function advance(now){
    const next=Math.min(end,Math.floor((now-base)*15/1000))
    if(next>=0&&next!==Number(frame.value)){
      frame.value=next
      draw()
    }
    if(next===end)pause()
    else tick=requestAnimationFrame(advance)
  }
  function play(){
    pause()
    if(Number(frame.value)===end)frame.value=0
    base=performance.now()-1000*Number(frame.value)/15
    playing=true
    $('play').textContent='Pause'
    draw()
    tick=requestAnimationFrame(advance)
  }
  function rotate(value){
    yaw=((value%360)+360)%360
    draw()
  }
  $('play').onclick=()=>playing?pause():play()
  $('straight').onclick=()=>{pause();frame.value=0;draw()}
  $('snap').onclick=()=>{pause();frame.value=30;draw()}
  $('front').onclick=()=>rotate(0)
  $('side').onclick=()=>rotate(66)
  frame.oninput=()=>{pause();draw()}
  roll.oninput=draw
  stage.onpointerdown=e=>{
    if(!e.isPrimary)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:yaw}
    stage.setPointerCapture(e.pointerId)
  }
  // A horizontal fling can swallow the next button click. Claim only
  // single-finger orbits so a vertical swipe can still scroll the page.
  stage.addEventListener('touchmove',e=>{
    if(!drag||!e.cancelable||e.touches.length!==1)return
    const finger=e.touches[0]
    const dx=Math.abs(finger.clientX-drag.x),dy=Math.abs(finger.clientY-drag.y)
    if(Math.max(dx,dy)<4)return
    drag.horizontal??=dx>dy
    if(drag.horizontal)e.preventDefault()
  },{passive:false})
  stage.onpointermove=e=>{
    if(drag?.id===e.pointerId)rotate(drag.start+Math.round((e.clientX-drag.x)*270/slots[0].clientWidth))
  }
  stage.onlostpointercapture=()=>{drag=null}
  stage.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      rotate(yaw+(e.key==='ArrowRight'?5:-5))
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  const observer=new ResizeObserver(resize)
  observer.observe(stage)
  canvas.addEventListener('webglcontextlost',()=>{pause();observer.disconnect();fallback()})
  resize()
}

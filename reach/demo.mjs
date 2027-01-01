import * as T from '../vendor/three.js'
import {pose,end,x} from './arm.mjs'
const $=id=>document.getElementById(id)
const stage=$('stage'),canvas=document.querySelector('canvas')
const frame=$('frame'),guess=$('guess')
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
  const camera=new T.OrthographicCamera(-380,380,150,-150,1,3000)
  const origin=new T.Vector3(240,40,-156)
  const up=new T.Vector3(0,1,0)
  const paint=(color,shine=65)=>new T.MeshPhongMaterial({color,shininess:shine,specular:0x646464})
  const flat=color=>new T.MeshBasicMaterial({color})
  const gold=paint(0xc7904d),brass=paint(0xffd498),steel=paint(0x38495d),dark=paint(0x132031)
  const sphere=new T.SphereGeometry(1,36,24),bar=new T.CylinderGeometry(1,1,1,40)
  const cube=new T.BoxGeometry()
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
  function link(scene,color){
    const group=new T.Group()
    scene.add(group)
    collar(group,steel,9,288,0)
    collar(group,color,15,192,0)
    for(const s of [-1,1]){
      collar(group,gold,16,9,s*98)
      collar(group,brass,14,7,s*106)
      collar(group,dark,15.5,3,s*86)
      collar(group,brass,10,30,s*123)
    }
    return (a,b)=>{
      group.position.addVectors(a,b).multiplyScalar(.5)
      group.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
    }
  }
  function bearing(scene,material,r){
    const group=new T.Group()
    scene.add(group)
    group.rotation.x=Math.PI/2
    collar(group,dark,r,34,0)
    for(const s of [-1,1]){
      collar(group,gold,r,6,16*s)
      collar(group,material,r*.81,5,20*s)
      collar(group,dark,r*.5,5,23*s)
      collar(group,brass,r*.34,6,25*s)
      collar(group,steel,r*.13,7,26*s)
    }
    return group
  }
  function rig(id,color,trailColor){
    const scene=new T.Scene()
    scene.add(new T.HemisphereLight(0xe9f4ff,0x657698,1.45))
    for(const [a,b,c,w,t] of [[-2,4,2,2.25,0xffead5],[2,3,-2,2.5,0xcce5ff],[1,-2,1,.6,0xb9ddff]]){
      const light=new T.DirectionalLight(t,w)
      light.position.set(a,b,c)
      scene.add(light)
    }
    const enamel=paint(color,36)
    const shoulder=bearing(scene,steel,33),elbow=bearing(scene,enamel,30)
    const wrist=mesh(scene,sphere,brass,[0,0,0],[21,21,21])
    const upper=link(scene,enamel),lower=link(scene,enamel)
    const ring=mesh(scene,new T.TorusGeometry(31,2.7,10,80),flat(0xfff9de),[0,0,0],[1,1,1])
    const gap=mesh(scene,bar,flat(0xfff9de),[0,0,0],[2,1,2])
    gap.rotation.x=Math.PI/2
    const panel=new T.Group()
    scene.add(panel)
    mesh(panel,cube,steel,[0,0,0],[148,174,9])
    const face=paint(0x375270,16)
    for(let i=-4;i<=4;i++)mesh(panel,cube,face,[0,18*i,6],[134,16,5])
    for(const s of [-1,1]){
      mesh(panel,cube,dark,[s*71,0,6],[8,174,6])
      mesh(panel,cube,brass,[s*71,-61,10],[4,24,2])
    }
    const trail=Array.from({length:6},(_,i)=>{
      const r=6-i*.6
      return mesh(scene,sphere,flat(trailColor),[0,0,0],[r,r,r])
    })
    return (p,history)=>{
      const row=p[id]
      elbow.position.set(...row.elbow)
      // Keep each hinge pin normal to the current bend plane.
      const pin=new T.Vector3(-row.wrist[2],0,x).normalize()
      shoulder.quaternion.setFromUnitVectors(up,pin)
      elbow.quaternion.copy(shoulder.quaternion)
      wrist.position.set(...row.wrist)
      upper(shoulder.position,elbow.position)
      lower(elbow.position,wrist.position)
      ring.position.set(...p.locked.wrist)
      ring.quaternion.copy(camera.quaternion)
      gap.position.addVectors(ring.position,wrist.position).multiplyScalar(.5)
      gap.visible=id==='free'&&p.miss>0
      gap.scale.y=p.miss
      panel.position.set(x,p.panelY,82)
      trail.forEach((dot,i)=>dot.position.set(...history[i][id].elbow))
      renderer.render(scene,camera)
    }
  }
  const rigs=[rig('locked',0xdd3325,0xffad87),rig('free',0x039484,0x71e6d4)]
  const slots=[...document.querySelectorAll('.viewport')]
  let yaw=0,playing=false,tick=0,base=0,drag=null
  function draw(){
    const i=Number(frame.value),g=Number(guess.value)
    const p=pose(i,g)
    const history=Array.from({length:6},(_,n)=>pose(Math.max(0,i-n-1),g))
    const a=yaw*Math.PI/180
    camera.position.set(1200*Math.sin(a),0,1200*Math.cos(a)).add(origin)
    camera.lookAt(origin)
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
      camera.top=Math.max(146,380*h/w)
      camera.bottom=-camera.top
      camera.right=camera.top*w/h
      camera.left=-camera.right
      camera.updateProjectionMatrix()
      drawRig(p,history)
    })
    $('number').value=i+' / 48'
    $('percent').value=g+'%'
    $('lockAngle').value=p.locked.degrees.toFixed(1)+'° bend'
    $('freeAngle').value=p.free.degrees.toFixed(1)+'° bend'
    $('freeGap').value=p.miss.toFixed(1)+' mm short'
    $('front').setAttribute('aria-pressed',yaw===0)
    $('side').setAttribute('aria-pressed',yaw===90)
    stage.dataset.yaw=yaw
    $('hint').textContent=g===0?'At 0% both arms follow the same path. Increase the depth guess to see the red elbow straighten.':
      p.miss<.05?'Both wrists meet the target. Choose frame 24 to compare their positions behind the shutter.':
      yaw===0?'The red elbow straightens near frame 24. Choose Side view to uncover the gap.':
      'The red wrist meets the white ring. The green wrist stops short to keep the elbow bent.'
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
    const next=Math.min(end,Math.floor((now-base)/150))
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
    base=performance.now()-150*Number(frame.value)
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
  $('replay').onclick=()=>{frame.value=0;play()}
  $('snap').onclick=()=>{pause();frame.value=24;draw()}
  $('front').onclick=()=>rotate(0)
  $('side').onclick=()=>rotate(90)
  frame.oninput=()=>{pause();draw()}
  guess.oninput=draw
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

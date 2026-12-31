import * as T from '../vendor/three.js'
import events from '../ground/input.mjs'

const tau=Math.PI*2
const metal=color=>new T.MeshStandardMaterial({color,metalness:.74,roughness:.3})
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false})
function mesh(root,geometry,material,x=0,y=0,z=0){
  const part=new T.Mesh(geometry,material)
  part.position.set(x,y,z)
  root.add(part)
  return part
}

function floor(root){
  const graphite=metal(0x242035), silver=metal(0xa5a5bd), ink=metal(0x110e21)
  const violet=light(0xb592ff), coral=light(0xff698c)
  for(const [top,bottom,y,h,mat] of [
    [1.07,1.18,-.02,.06,graphite],[1.18,1.18,-.08,.06,ink],
    [1.19,1.13,-.125,.03,silver],[1.13,.94,-.19,.1,graphite],
    [.94,.81,-.28,.08,ink],[.81,.6,-.35,.06,silver]
  ]){
    mesh(root,new T.CylinderGeometry(top,bottom,h,96),mat,0,y)
  }
  const ring=(radius,width,y,mat,sweep=tau)=>{
    const part=mesh(root,new T.TorusGeometry(radius,width,8,144,sweep),mat,0,y)
    part.rotation.x=-Math.PI/2
    return part
  }
  const bezel=metal(0x594264)
  for(let i=0;i<8;i++){
    const segment=new T.Shape()
    const gap=.055, end=tau/8-gap
    segment.moveTo(1.098*Math.cos(gap+.018),1.098*Math.sin(gap+.018))
    segment.absarc(0,0,1.225,gap,end)
    segment.absarc(0,0,1.098,end-.018,gap+.018,true)
    segment.closePath()
    const casework=mesh(root,new T.ExtrudeGeometry(segment,{depth:.055,bevelSegments:2,bevelThickness:.012,bevelSize:.01,curveSegments:16}),bezel)
    casework.rotation.set(-Math.PI/2,0,i*tau/8)
    casework.position.y=-.09
  }
  ring(1.07,.018,.009,silver)
  ring(1.13,.009,-.018,violet)
  ring(1.18,.007,-.068,coral)
  ring(1.01,.006,.011,graphite)
  ring(.87,.004,.011,graphite)
  ring(.44,.003,.011,graphite)
  ring(.428,.0018,.012,silver)
  ring(.17,.003,.011,silver)
  ring(.125,.004,.011,graphite)
  ring(.73,.008,-.366,violet)
  for(let i=0;i<8;i++){
    const arc=ring(.98,.006,.012,i%2?violet:coral,.67)
    arc.rotation.z=i*tau/8+.055
    const a=i*tau/8
    const tab=mesh(root,new T.BoxGeometry(.105,.074,.08),silver,1.176*Math.cos(a),-.047,1.176*Math.sin(a))
    const led=mesh(root,new T.BoxGeometry(.073,.014,.033),coral,1.176*Math.cos(a),-.009,1.176*Math.sin(a))
    led.rotation.y=-a
    tab.rotation.y=-a
  }
  const inset=ring(.993,.003,.012,silver)
  inset.scale.z=.55
  const ticks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),silver,120)
  const matrix=new T.Matrix4()
  for(let i=0;i<ticks.count;i++){
    const a=i*tau/ticks.count
    matrix.makeRotationY(-a).scale(new T.Vector3(i%5?.014:.036,.004,.005))
    matrix.setPosition(.93*Math.cos(a),.012,.93*Math.sin(a))
    ticks.setMatrixAt(i,matrix)
  }
  root.add(ticks)
  // Faint inlaid grid on the ceramic, clipped to the measuring area.
  const lines=[]
  for(let i=-10;i<=10;i++){
    const u=i/10, span=Math.sqrt(1-u*u)
    lines.push(u,.011,-span,u,.011,span,-span,.011,u,span,.011,u)
  }
  const grid=new T.BufferGeometry()
  grid.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  root.add(new T.LineSegments(grid,new T.LineBasicMaterial({color:0x483860,transparent:true,opacity:.42})))
}

// A synthetic sole with a soft radial spill. The event list supplies only
// centers and times, so the heel, tread and direction are illustrative.
function sole(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  const glow=ctx.createRadialGradient(128,128,10,128,128,128)
  glow.addColorStop(0,'#ff74b9cc')
  glow.addColorStop(.47,'#ff477266')
  glow.addColorStop(.76,'#e4259222')
  glow.addColorStop(1,'#c9008500')
  ctx.fillStyle=glow
  ctx.fillRect(0,0,256,256)
  ctx.translate(128,128)
  ctx.shadowColor='#ff2d72'
  ctx.shadowBlur=16
  ctx.fillStyle='#fff0e1'
  for(const [y,w,h] of [[-79,44,13],[-59,60,15],[-37,64,15],[-15,60,15],[7,50,12],[40,45,14],[60,48,14],[80,38,13]]){
    ctx.beginPath()
    ctx.roundRect(-w/2,y-h/2,w,h,5)
    ctx.fill()
  }
  ctx.shadowBlur=0
  ctx.globalCompositeOperation='destination-out'
  ctx.beginPath()
  ctx.moveTo(-10,-94)
  ctx.lineTo(4,-12)
  ctx.lineTo(2,96)
  ctx.lineTo(-5,96)
  ctx.lineTo(-4,-12)
  ctx.lineTo(-17,-94)
  ctx.fill()
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

function mark(root,texture,[start,foot,x,z]){
  const group=new T.Group()
  group.position.set(x,.018,z)
  root.add(group)
  const options={transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}
  const tread=mesh(group,new T.PlaneGeometry(.48,.48),new T.MeshBasicMaterial({...options,map:texture}))
  tread.rotation.x=-Math.PI/2
  tread.rotation.z=foot==='leftFoot'?.16:-.16
  tread.scale.x=foot==='leftFoot'?1:-1
  const ripple=mesh(group,new T.TorusGeometry(.13,.003,6,80),new T.MeshBasicMaterial({...options,color:0xff629e}))
  ripple.rotation.x=Math.PI/2
  const flecks=new T.InstancedMesh(new T.OctahedronGeometry(.006),new T.MeshBasicMaterial({...options,color:0xffb3aa}),24)
  group.add(flecks)
  flecks.frustumCulled=false
  const matrix=new T.Matrix4()
  const dial=new T.InstancedMesh(new T.BoxGeometry(.006,.004,.019),new T.MeshBasicMaterial({...options,color:0xff97c2}),36)
  group.add(dial)
  dial.frustumCulled=false
  for(let i=0;i<36;i++){
    const angle=tau*i/36
    matrix.makeRotationY(angle).setPosition(.174*Math.sin(angle),0,.174*Math.cos(angle))
    dial.setMatrixAt(i,matrix)
  }
  return (frame,rebuild)=>{
    const age=frame-start
    // The demonstration jumps from 102 to 239. Its visited list lacks 231.
    group.visible=age>=0&&age<36&&(rebuild||start!==231)
    if(!group.visible)return
    const progress=age/36, weight=1-progress
    dial.count=36-age
    dial.material.opacity=weight
    tread.material.opacity=weight
    ripple.material.opacity=weight*.81
    ripple.scale.setScalar(.88+progress*.43)
    flecks.material.opacity=weight
    for(let i=0;i<flecks.count;i++){
      const a=i*2.4
      const radius=.09+progress*.13+.044*Math.sin(i*14.3)
      const h=.12*Math.sin(progress*Math.PI)*Math.sin(i*37.8)**2
      matrix.makeScale(1,1.5,1).setPosition(radius*Math.cos(a),h,radius*Math.sin(a))
      flecks.setMatrixAt(i,matrix)
    }
    flecks.instanceMatrix.needsUpdate=true
  }
}

export function create({root}){
  floor(root)
  const texture=sole()
  const marks=events.map(event=>mark(root,texture,event))
  return {
    dispose(){
      root.traverse(part=>{if(part.isInstancedMesh)part.dispose()})
    },
    width:2.86,height:2.78,yaw:-.1,pitch:.98,phase:240/360,
    update({t,value}){
      const frame=Math.round(t*360)
      for(const render of marks)render(frame,value>=.5)
    }
  }
}

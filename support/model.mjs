import * as T from '../vendor/three.js'
import {ankleHeight} from './motion.mjs'

const paint=(color,shine=42,specular=0x515563)=>new T.MeshPhongMaterial({color,shininess:shine,specular})
const enamel=paint(0xcb2432), china=paint(0xede9dc), brass=paint(0xfc9929,24,0xffbb53)
const graphite=paint(0x26354a), steel=paint(0x697d91), rubber=paint(0x101925,18,0x1d2532)
const flat=color=>new T.MeshBasicMaterial({color})
const mint=flat(0x70ffe2), apricot=flat(0xff9a47), ivory=flat(0xfff9dc)
function group(parent){
  const g=new T.Group()
  parent.add(g)
  return g
}
function mesh(parent,mat,geo,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
function box(parent,mat,x,y,z,w,h,d){
  return mesh(parent,mat,new T.BoxGeometry(w,h,d),x,y,z)
}
function dial(parent,mat,x,y,z,r,d,n=40){
  const m=mesh(parent,mat,new T.CylinderGeometry(r,r,d,n),x,y,z)
  m.rotation.x=Math.PI/2
  return m
}
function ball(parent,mat,x,y,z,w,h=w,d=w){
  const m=mesh(parent,mat,new T.SphereGeometry(1,32,18),x,y,z)
  m.scale.set(w,h,d)
  return m
}
// Loft soft rectangular or elliptical sections with independently offset centers.
function shell(parent,mat,rings,power=.85){
  const n=40, positions=[],indices=[]
  const profile=v=>Math.sign(v)*Math.abs(v)**power
  for(const [i,[y,w,d=w,z=0]] of rings.entries()){
    for(let j=0;j<n;j++){
      const a=j/n*2*Math.PI, k=i*n+j, next=i*n+(j+1)%n
      positions.push(w*profile(Math.sin(a)),y,z+d*profile(Math.cos(a)))
      if(i) indices.push(k-n,next-n,k,next-n,next,k)
    }
  }
  // Split the caps from the sidewall so smooth normals stop at the ledge.
  const bottom=rings.length*n, top=bottom+n
  positions.push(...positions.slice(0,3*n),...positions.slice(-3*n))
  for(let i=1;i<n-1;i++) indices.push(bottom,bottom+i+1,bottom+i,top,top+i,top+i+1)
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.computeVertexNormals()
  return mesh(parent,mat,geo)
}
function body(scene){
  const pelvis=group(scene)
  shell(pelvis,graphite,[[-40,76,50],[-15,122,74],[30,144,78],[64,136,68]])
  shell(pelvis,enamel,[[14,132,70],[25,153,86],[65,162,88],[76,155,84],[80,136,76]],.64)
  shell(pelvis,brass,[[77,141,76],[88,141,76],[94,133,73]],.64)
  shell(pelvis,graphite,[[94,130,70],[106,115,62],[109,100,59]],.64)
  for(const side of [-1,1]){
    dial(pelvis,china,0,40,side*84,49,18)
    dial(pelvis,graphite,0,40,side*95,35,12)
    dial(pelvis,brass,0,40,side*104,26,12,8)
    dial(pelvis,ivory,0,40,side*111,12,4)
  }
  return pelvis
}
function foot(scene){
  const boot=group(scene)
  shell(boot,rubber,[[0,63,128,50],[7,75,140,50],[23,75,140,50],[30,71,134,50]],.52)
  shell(boot,china,[[24,74,139,50],[36,76,138,50],[47,74,134,50]],.52)
  shell(boot,enamel,[[45,74,132,50],[61,74,126,48],[78,72,109,40],[94,67,88,25],[119,57,58,0]],.66)
  shell(boot,graphite,[[43,75,36,149],[54,75,37,149],[68,71,34,144],[76,60,28,134]],.52)
  for(let i=0;i<3;i++) box(boot,china,0,80+i*10,139-i*18,96,7,11).rotation.x=.45
  ball(boot,graphite,0,ankleHeight,0,62)
  for(const sign of [-1,1]){
    const hub=group(boot)
    hub.rotation.y=sign*Math.PI/2
    dial(hub,graphite,0,ankleHeight,61,37,13)
    dial(hub,brass,0,ankleHeight,69,23,8,8)
  }
  return boot
}
function limb(scene){
  const thigh=group(scene), shin=group(scene), knee=group(scene)
  ball(thigh,graphite,0,0,0,71)
  shell(thigh,graphite,[[10,58],[370,42],[440,45]])
  shell(thigh,china,[[54,58],[69,78],[96,84,87],[158,82,85],[270,65,69],[339,56,61],[353,49,54]])
  shell(thigh,enamel,[[82,84,88],[128,86,90],[142,83,87]])
  shell(thigh,brass,[[149,84,87],[161,84,87]])
  shell(thigh,steel,[[353,50,53],[371,55,54],[383,49]])
  shell(shin,graphite,[[0,43],[168,44],[425,38],[445,42]])
  shell(shin,enamel,[[59,57,57],[83,71,72],[134,79,80],[183,75,80],[298,52,55],[347,45,47],[355,41,44]])
  shell(shin,china,[[128,79,82],[150,80,83],[155,79,83]])
  shell(shin,brass,[[162,79,82],[174,78,82]])
  shell(shin,steel,[[350,44],[368,47],[378,44]])
  ball(knee,rubber,0,0,0,68)
  ball(knee,china,0,0,43,70,79,48)
  dial(knee,graphite,0,0,87,37,12)
  dial(knee,brass,0,0,95,25,9,8)
  for(const sign of [-1,1]){
    const hub=group(knee)
    hub.rotation.y=sign*Math.PI/2
    dial(hub,steel,0,0,61,43,17)
    dial(hub,graphite,0,0,72,29,8)
    dial(hub,brass,0,0,77,18,6,6)
  }
  const boot=foot(scene)
  function connect(link,a,b){
    link.position.fromArray(a)
    const axis=new T.Vector3().fromArray(b).sub(link.position).normalize()
    link.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis)
  }
  return leg=>{
    connect(thigh,leg.hip,leg.knee)
    connect(shin,leg.knee,leg.ankle)
    knee.position.fromArray(leg.knee)
    knee.rotation.z=Math.atan2(leg.ankle[0]-leg.hip[0],leg.hip[1]-leg.ankle[1])
    boot.position.set(leg.ankle[0],leg.lift,0)
  }
}
function shadeTexture(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#020915')
  gradient.addColorStop(.47,'#020915cf')
  gradient.addColorStop(1,'#02091500')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
function footprint(scene,texture){
  const pad=group(scene)
  const shade=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false})
  const shadow=mesh(pad,shade,new T.PlaneGeometry(306,466),0,1,50)
  shadow.rotation.x=-Math.PI/2
  const outline=group(pad)
  for(const sign of [-1,1]){
    box(outline,mint,sign*94,3,50,9,5,311)
    box(outline,mint,0,3,50+sign*151,188,5,9)
  }
  const gap=group(pad)
  const stem=box(gap,apricot,0,0,0,9,1,9)
  const marker=box(gap,ivory,0,0,0,44,8,9)
  const drift=box(gap,apricot,0,0,0,1,6,10)
  return leg=>{
    pad.position.x=leg.target
    shadow.position.x=leg.slip+leg.lift*.32+8
    shadow.scale.set(1+leg.lift/460,1+leg.lift/1100,1)
    shade.opacity=1/(1+leg.lift/90)
    const loss=leg.lift>1e-7
    outline.children.forEach(m=>m.material=loss?apricot:mint)
    gap.visible=loss
    stem.scale.y=Math.max(1,leg.lift)
    stem.position.set(leg.slip,leg.lift/2,204)
    marker.position.set(leg.slip,leg.lift,204)
    drift.scale.x=Math.max(1,Math.abs(leg.slip))
    drift.position.set(leg.slip/2,4,204)
  }
}
export function machine(scene){
  const deck=group(scene), pelvis=body(scene)
  shell(deck,graphite,[[-61,600,255,50],[-30,640,286,50],[-15,642,286,50]],.46)
  shell(deck,steel,[[-15,642,286,50],[-7,641,287,50]],.46)
  shell(deck,paint(0x3e5369,16,0x17202a),[[-7,641,287,50],[0,634,280,50]],.46)
  for(let i=-11;i<=11;i++) box(deck,i%2?steel:china,i*50,-1,294,4,4,i%2?18:43)
  const texture=shadeTexture()
  const legs=[limb(scene),limb(scene)], marks=[footprint(scene,texture),footprint(scene,texture)]
  const pool=mesh(scene,new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.48,depthWrite:false}),new T.PlaneGeometry(600,401),0,.4,30)
  pool.rotation.x=-Math.PI/2
  const line=group(scene)
  for(let i=-4;i<=4;i++) box(line,ivory,i*38,0,0,24,6,5)
  const arrow=group(scene)
  const shaft=box(arrow,mint,0,0,0,10,1,10)
  mesh(arrow,mint,new T.ConeGeometry(23,31,16),0,15,0).rotation.x=Math.PI
  const key=new T.DirectionalLight(0xffedd9,2.1)
  key.position.set(-5,7,6)
  const rim=new T.DirectionalLight(0xb8edff,2.65)
  rim.position.set(3,4,-5)
  scene.add(key,rim,new T.HemisphereLight(0xe6f4ff,0xb5a1bd,1.3))
  return (pose,width)=>{
    deck.scale.x=(width+280)/1280
    deck.children.slice(3).forEach((m,i)=>{
      m.position.x=(i-11)*50/deck.scale.x
      m.visible=Math.abs(m.position.x)<550
    })
    pool.position.x=pose.x*.55
    pool.scale.x=width/950
    pelvis.position.set(pose.x,pose.y+ankleHeight,0)
    line.position.set(pose.x,pelvis.position.y+135+pose.drop,0)
    arrow.visible=pose.drop>31
    arrow.position.set(pose.x,pelvis.position.y+119,0)
    shaft.position.y=(pose.drop+28)/2
    shaft.scale.y=Math.max(1,pose.drop-28)
    pose.legs.forEach((leg,i)=>{legs[i](leg); marks[i](leg)})
  }
}

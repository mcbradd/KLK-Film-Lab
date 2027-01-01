import * as T from '../vendor/three.js'
import {radius,length,target,last} from './motion.mjs'

function finish(color,shininess=36,specular=0x5e5555){
  return new T.MeshPhongMaterial({color,shininess,specular})
}
const red=finish(0xcd2333), ivory=finish(0xf9f1df), gold=finish(0xffa935,26,0xffdd99)
const ink=finish(0x182336),steel=finish(0x53708a), rubber=finish(0x101a28,24,0x21282e)
const mint=new T.MeshBasicMaterial({color:0x95fff2})
function group(parent){
  const g=new T.Group()
  parent.add(g)
  return g
}
function part(parent,mat,geometry,x,y,z){
  const mesh=new T.Mesh(geometry,mat)
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
function box(parent,mat,x,y,z,w,h,d){
  return part(parent,mat,new T.BoxGeometry(w,h,d),x,y,z)
}
function cap(parent,mat,x,y,z,r,d,n=48){
  const mesh=part(parent,mat,new T.CylinderGeometry(r,r,d,n),x,y,z)
  mesh.rotation.x=Math.PI/2
  return mesh
}
function lip(parent,mat,x,y,z,r,d){
  return part(parent,mat,new T.TorusGeometry(r,d,10,64),x,y,z)
}
function screw(parent,x,y,z,r){
  cap(parent,ink,x,y,z,r,1)
  cap(parent,steel,x,y,z+.8,r*.68,1.3,6)
}
// Extruded enamel panel with a small radius on every edge.
function plate(parent,mat,x,y,z,w,h,d,r=3){
  const p=new T.Shape(),a=w/2,b=h/2
  p.moveTo(-a+r,-b)
  p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r)
  p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b)
  p.lineTo(-a+r,b);p.quadraticCurveTo(-a,b,-a,b-r)
  p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b)
  const geom=new T.ExtrudeGeometry(p,{depth:d-2,bevelSize:1,bevelThickness:1,bevelSegments:3,curveSegments:5})
  return part(parent,mat,geom,x,y,z-d/2+1)
}

export function machine(scene){
  const base=group(scene), arm=group(scene), grip=group(scene)
  arm.matrixAutoUpdate=grip.matrixAutoUpdate=false
  // Rail and sliding carriage
  plate(scene,steel,0,-70,-44,188,22,13,8)
  plate(scene,ink,0,-70,-37,184,14,4,6)
  box(scene,gold,0,-70,-34,172,2,2)
  for(const side of [-1,1]){
    plate(scene,ivory,side*90,-70,-38,10,26,16)
    screw(scene,side*90,-70,-29,3)
  }
  plate(base,red,0,0,-33,50,38,18,7)
  cap(base,rubber,0,0,-18,23,12)
  cap(base,steel,0,0,-3,21,20)
  cap(base,ivory,0,0,9,19,7)
  cap(base,ink,0,0,13,14,3)
  cap(base,gold,0,0,15,10,4,12)
  cap(base,ink,0,0,18,5,2,6)
  // Link behind the rotor
  plate(arm,ink,0,length/2,-14,32,length,19,12)
  plate(arm,red,0,length/2,-4,28,length-6,10,11)
  plate(arm,ivory,0,56,2,19,57,4,8)
  for(let i=0;i<4;i++) box(arm,ink,0,43+i*6,4.4,12,2.5,1.4).rotation.z=.25
  for(const s of [-1,1]) box(arm,gold,18*s,length/2,-13,4,116,6)
  // Three ceramic fingers clamp a rotor with a ribbed copper face.
  cap(grip,ink,0,0,0,40,13)
  cap(grip,steel,0,0,8,38,6)
  cap(grip,rubber,0,0,12,radius,6,72)
  cap(grip,gold,0,0,17,radius,8,72)
  lip(grip,gold,0,0,21,radius-2,2)
  cap(grip,ink,0,0,21,32,3)
  cap(grip,red,0,0,23,29,3)
  for(let i=0;i<12;i++){
    const spoke=group(grip)
    spoke.rotation.z=i*Math.PI/6
    box(spoke,gold,0,21.5,25,3.8,11,2.5).rotation.z=-.35
  }
  cap(grip,ink,0,0,26,15,5)
  lip(grip,ivory,0,0,28,12,1.4)
  cap(grip,gold,0,0,29,8,3,6)
  cap(grip,mint,0,0,31,4,2)
  for(let i=0;i<3;i++){
    const jaw=group(grip)
    jaw.rotation.z=i*2*Math.PI/3
    plate(jaw,ink,0,40,1,25,30,13,7)
    plate(jaw,ivory,0,48,13,22,12,24,4)
    box(jaw,rubber,0,41,16,16,2,12)
    plate(jaw,red,0,44,27,17,17,6,4)
    screw(jaw,0,45,31,4.5)
  }
  // Plate on the rear face for a full turntable inspection.
  cap(grip,steel,0,0,-10,32,9)
  cap(grip,ink,0,0,-16,26,7)
  cap(grip,red,0,0,-21,21,5)
  cap(grip,gold,0,0,-24,10,6,6)
  for(let f=0;f<=last;f+=4){
    const {x,y}=target(f)
    if(f%48===0) lip(scene,mint,x,y,0,6,1.5)
    else cap(scene,mint,x,y,0,1.6,1.5,12)
  }
  const sun=new T.DirectionalLight(0xffeed4,2.15)
  sun.position.set(-35,75,85)
  const rim=new T.DirectionalLight(0xb9eaff,2.6)
  rim.position.set(24,55,-40)
  const fill=new T.HemisphereLight(0xe6f7ff,0xbc91a5,1.45)
  scene.add(sun,rim,fill)
  return p=>{
    base.position.copy(p.base)
    arm.matrix.copy(p.arm)
    grip.matrix.copy(p.grip)
    arm.matrixWorldNeedsUpdate=grip.matrixWorldNeedsUpdate=true
  }
}

import * as T from '../vendor/three.js'

const upper=2.35, lower=2.05, offset=1.05, contact=.46
const base=new T.Vector3(-2.44,-1.04,0)
const minReach=upper-lower, maxReach=upper+lower

// Angles are measured in the working plane. The elbow stays above the ray
// from the shoulder to the wrist, including at the two collinear limits.
export function solve(x,y) {
  const requested=Math.hypot(x,y)
  const reach=T.MathUtils.clamp(requested,minReach,maxReach)
  const direction=requested ? Math.atan2(y,x) : 0
  const angle=direction+Math.acos(T.MathUtils.clamp(
    (reach*reach+upper*upper-lower*lower)/(2*reach*upper),-1,1))
  const forearm=Math.atan2(reach*Math.sin(direction)-upper*Math.sin(angle),
                           reach*Math.cos(direction)-upper*Math.cos(angle))
  return {angle,forearm,reach,requested}
}

function target(t,option) {
  const phase=t*2*Math.PI
  const tilt=.28*Math.cos(phase)
  const wrist=new T.Vector3(1.17+.33*Math.sin(phase)+1.05*option,.22+.53*Math.cos(phase),0)
  return {wrist,tilt}
}

export function create({root}) {
  const metal=(color,metalness=.72,roughness=.26)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const dark=metal(0x202b40), silver=metal(0xa6bbca), brass=metal(0xf3a135)
  const enamel=metal(0xff6621,.32,.23), white=metal(0xf6e8cc,.32)
  const ice=new T.MeshBasicMaterial({color:0x5cfaff}), red=new T.MeshBasicMaterial({color:0xff4062})
  function group(parent,x=0,y=0){
    const obj=new T.Group()
    parent.add(obj)
    obj.position.set(x,y,0)
    return obj
  }
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,mat)
    parent.add(obj)
    obj.position.set(x,y,z)
    return obj
  }
  function drum(parent,x,y,z,r,h,mat,axis='z',end=r){
    const obj=mesh(parent,new T.CylinderGeometry(end,r,h,40),mat,x,y,z)
    if(axis==='z')obj.rotation.x=Math.PI/2
    if(axis==='x')obj.rotation.z=-Math.PI/2
    return obj
  }
  function panel(parent,points,depth,mat,z=0){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelSize:.02,bevelThickness:.02,bevelSegments:3})
    return mesh(parent,geometry,mat,0,0,z-depth/2)
  }
  function hinge(parent,r){
    drum(parent,0,0,0,r,.64,dark)
    for(const side of [-1,1]){
      drum(parent,0,0,side*.34,r*.93,.064,silver)
      drum(parent,0,0,side*.39,r*.79,.05,dark)
      drum(parent,0,0,side*.42,r*.66,.04,brass)
      drum(parent,0,0,side*.45,r*.47,.04,dark)
      const bolt=mesh(parent,new T.CylinderGeometry(r*.34,r*.34,.06,6),white,0,0,side*.48)
      bolt.rotation.x=Math.PI/2
    }
  }
  function beam(parent,length,finish){
    panel(parent,[[0,-.26],[length,-.2],[length,.2],[0,.26]],.4,dark)
    for(const sign of [-1,1]){
      const z=sign*.24
      panel(parent,[[0,-.29],[length-.3,-.21],[length,-.1],[length,.19],[.4,.31],[0,.31]],.09,finish,z)
      panel(parent,[[.37,-.09],[length-.48,-.08],[length-.32,.04],[.48,.12]],.02,dark,sign*.306)
      panel(parent,[[.51,-.035],[length-.57,-.03],[length-.49,.016],[.55,.059]],.014,silver,sign*.34)
      for(let i=0;i<3;i++){
        const x=.56+i*.13
        panel(parent,[[x,-.22],[x+.06,-.22],[x+.11,-.13],[x+.05,-.13]],.01,white,sign*.305)
      }
    }
  }
  root.position.set(-.36,.1,0)
  const mount=group(root,base.x,base.y)
  drum(mount,0,-.82,0,.71,.15,dark,'y')
  drum(mount,0,-.71,0,.56,.08,brass,'y')
  drum(mount,0,-.53,0,.52,.29,silver,'y',.34)
  drum(mount,0,-.29,0,.36,.24,dark,'y')
  const arm=group(mount)
  const forearm=group(arm,upper)
  const wrist=group(forearm,lower)
  beam(arm,upper,enamel)
  beam(forearm,lower,white)
  hinge(arm,.44)
  hinge(forearm,.37)
  hinge(wrist,.29)
  const coupling=group(root)
  for(const [x,r,width,mat] of [[.91,.36,.28,dark],[1.05,.46,.18,brass],[1.21,.33,.15,dark],
    [1.4,.54,.23,silver],[1.55,.49,.08,dark],[1.65,.42,.15,brass],[1.77,.33,.1,dark]]){
    drum(coupling,x,0,0,r,width,mat,'x')
  }
  for(let i=0;i<12;i++){
    const rib=group(coupling)
    rib.rotation.x=i*Math.PI/6
    mesh(rib,new T.BoxGeometry(.21,.05,.08),dark,1.4,.535)
  }
  drum(coupling,1.83,0,0,.22,.04,ice,'x')
  const contacts=[]
  for(const sign of [-1,1]){
    const finger=group(wrist)
    finger.scale.y=sign
    panel(finger,[[.1,.12],[.38,.13],[.6,.49],[.95,.62],[1.11,.61],[1.11,.51],[.97,.51],[.47,.4],[.28,.24]],.27,dark)
    panel(finger,[[.2,.18],[.34,.16],[.59,.52],[.94,.64],[1.1,.63],[1.1,.57],[.89,.57],[.49,.45]],.31,enamel)
    drum(finger,.55,.45,0,.105,.38,silver)
    drum(finger,.55,.45,0,.057,.41,dark)
    mesh(finger,new T.BoxGeometry(.13,.06,.26),silver,offset,.49)
    mesh(finger,new T.BoxGeometry(.13,.07,.86),silver,offset,.51)
    mesh(coupling,new T.BoxGeometry(.12,.075,.86),brass,offset,sign*.425)
    for(const z of [-.39,.39]){
      const pad=mesh(finger,new T.SphereGeometry(.089,16,12),ice,offset,contact,z)
      const socket=mesh(coupling,new T.SphereGeometry(.091,16,12),red,offset,sign*contact,z)
      const line=mesh(root,new T.CylinderGeometry(.024,.024,1,8),red)
      contacts.push({pad,socket,line})
    }
  }
  const original=target(0,0).wrist
  const copied=solve(original.x-base.x,original.y-base.y)
  const a=new T.Vector3(), b=new T.Vector3(), vertical=new T.Vector3(0,1,0)
  return {width:8.9,height:5.45,yaw:-.2,pitch:.08,phase:.5,
    update({t,value,option=0}){
      const pose=target(t,option)
      const solved=solve(pose.wrist.x-base.x,pose.wrist.y-base.y)
      const {angle,forearm:elbow}=value ? solved : copied
      arm.rotation.z=angle
      forearm.rotation.z=elbow-angle
      wrist.rotation.z=pose.tilt-elbow
      coupling.position.copy(pose.wrist)
      coupling.rotation.z=pose.tilt
      root.updateMatrixWorld()
      let maxGap=0
      for(const {pad,socket,line} of contacts){
        pad.getWorldPosition(a)
        socket.getWorldPosition(b)
        const gap=a.distanceTo(b)
        maxGap=Math.max(gap,maxGap)
        const touching=gap<1e-6
        socket.material=touching ? ice : red
        line.visible=!touching
        line.position.lerpVectors(a,b,.5).sub(root.position)
        line.scale.y=gap
        line.quaternion.setFromUnitVectors(vertical,b.sub(a).normalize())
      }
      return {...solved,gap:maxGap}
    }
  }
}

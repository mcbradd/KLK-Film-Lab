import {Vector3,Quaternion,Matrix4} from '../vendor/three.js'

export const length=150, radius=40, last=96
const axis=new Vector3(0,0,1)
const offset=new Matrix4().makeTranslation(0,length,0)
const pivot=t=>new Vector3(50-100*t,-70,0)
const rotation=t=>new Quaternion().setFromAxisAngle(axis,(1-2*t)*Math.PI/3)
const rigid=(position,q)=>new Matrix4().makeRotationFromQuaternion(q).setPosition(position)
const start=rigid(pivot(0),rotation(0)), end=rigid(pivot(1),rotation(1))

// Interpolating homogeneous matrix entries yields the same world points as
// interpolating each transformed vertex. Keep that affine map intact on the GPU.
export function pose(frame,method) {
  const t=frame/last
  const base=pivot(0).lerp(pivot(1),t)
  const q=rotation(0).slerp(rotation(1),t)
  const arm=rigid(base,q)
  if(method!=='pivot'){
    const a=start.elements,b=end.elements
    arm.fromArray(a.map((v,i)=>v+(b[i]-v)*t))
  }
  const grip=arm.clone().multiply(offset)
  if(method==='center'){
    // Restore the whole gripper at its interpolated center. Leave the link
    // on the point-blend track so the tip and hub remain coincident.
    grip.copy(rigid(new Vector3().setFromMatrixPosition(grip),q))
  }
  return {base,arm,grip}
}

// Independent constant-speed reference in the plane of the turning arm.
export function target(frame){
  const t=frame/last,theta=(60-120*t)*Math.PI/180
  return new Vector3(50-100*t-length*Math.sin(theta),length*Math.cos(theta)-70,0)
}

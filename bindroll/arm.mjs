import {Matrix4,Vector3} from '../vendor/three.js'

export const upper=288, lower=240, end=60
const rad=Math.PI/180
const offset=x=>new Matrix4().makeTranslation(x,0,0)
const roll=x=>new Matrix4().makeRotationX(x*rad)
const turn=y=>new Matrix4().makeRotationY(y*rad)
const bend=z=>new Matrix4().makeRotationZ(z*rad)
const rest=angle=>({shoulder:offset(0),elbow:offset(upper).multiply(roll(angle)),wrist:offset(lower)})
const source=rest(0)
const names=Object.keys(source)

function transfer(target,keys){
  // All rest transforms are parent-local. Preserve the complete local
  // pose: targetRest * newKey = sourceRest * originalKey.
  return Object.fromEntries(names.map(name=>[name,
    target[name].clone().invert().multiply(source[name]).multiply(keys[name])
  ]))
}

function forward(skeleton,keys){
  const world=new Matrix4(),joints={}
  for(const name of names){
    world.multiply(skeleton[name]).multiply(keys[name])
    joints[name]=new Vector3().setFromMatrixPosition(world)
  }
  return {...joints,tipTransform:world}
}

export function pose(frame,angle=60){
  const t=2*Math.PI*frame/end
  const flex=42*(1-Math.cos(t))
  const keys={
    shoulder:turn(15*Math.sin(t)).multiply(bend(26+8*Math.sin(t))),
    elbow:bend(-flex),
    wrist:offset(0)
  }
  const target=rest(angle)
  const original=forward(source,keys)
  const copy=forward(target,keys)
  const rebased=forward(target,transfer(target,keys))
  for(const rig of [copy,rebased])rig.gap=rig.wrist.distanceTo(original.wrist)
  return {flex,original,copy,rebased}
}

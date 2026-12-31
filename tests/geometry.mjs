// Run with node tests/geometry.mjs from LabPlayground.
import assert from 'node:assert/strict'
import * as T from '../vendor/three.js'
import {create as grip, solve} from '../scenes/grip.js'
import {create as hair, clearance} from '../scenes/hair.js'
import {create as wings} from '../scenes/wings.js'
import {create as trails} from '../scenes/trails.js'
import {create as lens} from '../scenes/lens.js'

function near(actual, expected, tolerance=1e-7) {
  assert.ok(Math.abs(actual-expected)<tolerance, `${actual} vs ${expected}`)
}

function snapshot(root) {
  const state=[]
  root.traverse(obj=>{
    state.push(obj.visible)
    if (!obj.visible) return
    // Opposite quaternions represent the same pose at the loop boundary.
    obj.updateMatrix()
    state.push(...obj.matrix.elements)
    if (obj.isMesh && !obj.frustumCulled) {
      state.push(...obj.geometry.attributes.position.array)
    }
  })
  return state
}

function checkSeek(root, update, value) {
  const sample=t=>{
    update({t,value,option:0})
    return snapshot(root)
  }
  const first=sample(0)
  const middle=sample(.37)
  const last=sample(1)
  assert.equal(last.length,first.length)
  last.forEach((number,i)=>near(number,first[i],1e-5))
  assert.deepEqual(sample(.37),middle)
  sample(0)
  assert.deepEqual(sample(.37),middle)
}

// Include both reach limits, the zero vector and a nearly collinear elbow.
for (const distance of [0,1e-16,.2,.3,.300000001,1.91,4.399999999,4.4,6]) {
  for (const direction of [-2,0,Math.PI/2]) {
    const {angle,forearm,reach}=solve(distance*Math.cos(direction),distance*Math.sin(direction))
    const ray=distance ? direction : 0
    near(reach,T.MathUtils.clamp(distance,.3,4.4))
    near(2.35*Math.cos(angle)+2.05*Math.cos(forearm),reach*Math.cos(ray))
    near(2.35*Math.sin(angle)+2.05*Math.sin(forearm),reach*Math.sin(ray))
    assert.ok(Math.sin(angle-ray)>=-1e-8)
  }
}

const armRoot=new T.Group(), hairRoot=new T.Group()
const arm=grip({root:armRoot}), strands=hair({root:hairRoot})
const lines=armRoot.children.filter(obj=>obj.geometry?.type==='CylinderGeometry')
const locks=hairRoot.children.filter(obj=>!obj.frustumCulled)
assert.equal(lines.length,4)
assert.equal(locks.length,18)
const shoulder=new T.Vector3(1.04,-.81,.23)
const point=new T.Vector3()
// The closest point lies inside the segment. Its center clears the shoulder
// while the larger of the two endpoint radii overlaps it.
const segment=[-1,1].map(x=>shoulder.clone().add(new T.Vector3(x,.85,0)))
near(clearance(segment,[.03,.12]),-.03)

for (const value of [0,1]) {
  for (let frame=0;frame<=240;frame++) {
    const t=frame/240
    const distance=strands.update({t,value})
    assert.ok(value ? distance>0 : distance<0)
    for (const [index,lock] of locks.entries()) {
      const positions=lock.geometry.attributes.position
      let nearest=Infinity
      for (let i=0;i<positions.count;i++) {
        point.fromBufferAttribute(positions,i)
        nearest=Math.min(nearest,point.distanceTo(shoulder)-.76)
      }
      assert.ok(index===17 && !value ? nearest<0 : nearest>0,`lock ${index}, frame ${frame}`)
    }
    for (const option of [0,.3,1]) {
      const state=arm.update({t,value,option})
      if (value) near(state.gap,state.requested-state.reach)
      if (option===1 && value) assert.ok(state.gap>0)
      for (const line of lines) {
        near(line.scale.y,state.gap)
        assert.equal(line.visible,state.gap>1e-6)
      }
    }
  }
  checkSeek(armRoot,arm.update,value)
  checkSeek(hairRoot,strands.update,value)
}
console.log('Grip and hair passed at 241 phases per state')

for (const id of ['light','fold']) {
  const root=new T.Group()
  const wing=wings({root,id})
  const halves=root.children[0].children.filter(group=>group.children.some(child=>child.isGroup))
  assert.equal(halves.length,2)
  assert.deepEqual(halves.map(half=>half.scale.x),[-1,1])
  const banks=halves.map(half=>half.children.filter(child=>child.isGroup))
  const rims=[]
  root.traverse(obj=>{
    if (obj.material?.color.getHex()===0x412331) rims.push(obj.material)
  })
  assert.ok(rims.length)
  for (const value of [0,1]) {
    for (const [t,pulse] of [[0,1],[.25,.5],[.5,0],[1,1]]) {
      wing.update({t,value})
      for (const side of banks) {
        assert.equal(side.length,3)
        side.forEach((bank,i)=>{
          near(bank.rotation.z,.12-i*.112+(id==='fold' ? .34 : .19)*pulse*(1-i*.21))
          near(bank.rotation.y,.11-i*.084+pulse*(.12+i*.08))
          near(bank.position.z,(i-1)*.165-(id==='fold' ? value*(1.17+i*.29) : 0))
        })
      }
      for (const rim of rims) near(rim.emissive.r,3.9*(id==='fold' ? .46 : value))
    }
    checkSeek(root,wing.update,value)
  }
}
console.log('Wing angles, spacing and rim lighting passed')

const camera=new T.PerspectiveCamera()
const lensRoot=new T.Group()
const scene=lens({root:lensRoot})
for (const value of [0,1]) {
  checkSeek(lensRoot,state=>scene.update({...state,camera}),value)
  near(camera.fov,2*Math.atan(12/(32+28*value))*180/Math.PI)
}

const root=new T.Group()
const trail=trails({root})
const strips=root.children.filter(obj=>obj.name==='strip')
const tubes=root.children.filter(obj=>obj.name==='tube')
assert.equal(strips.length,2)
assert.equal(tubes.length,2)
const positions=obj=>obj.geometry.attributes.position
function edge(strip, start=0) {
  const vertices=positions(strip)
  return new T.Vector3().fromBufferAttribute(vertices,start+8)
    .sub(new T.Vector3().fromBufferAttribute(vertices,start))
}
const draw=value=>trail.update({t:.5,value,camera})
camera.position.setFromSphericalCoords(10,Math.PI/2-trail.pitch,trail.yaw)
for (const value of [0,1]) {
  checkSeek(root,state=>trail.update({...state,camera}),value)
}
draw(1)
const fixed=tubes.map(tube=>positions(tube).array.slice())
let reference
for (let degrees=0;degrees<=360;degrees++) {
  camera.position.setFromSphericalCoords(10,Math.PI/2-trail.pitch,trail.yaw+degrees*Math.PI/180)
  draw(0)
  assert.ok(strips.every(obj=>obj.visible) && tubes.every(obj=>!obj.visible))
  const current=edge(strips[0])
  if (degrees===0) reference=current
  if (degrees===90) assert.ok(current.distanceTo(reference)>.1)
  if (degrees===360) near(current.distanceTo(reference),0,1e-5)
  for (const [index,strip] of strips.entries()) {
    let previous
    for (let i=0;i<150;i++) {
      const width=edge(strip,i*9)
      near(width.length(),[.36,.184][index]*(.018+.982*(1-i/149)**.62),1e-5)
      if (previous) assert.ok(width.dot(previous)>=0)
      previous=width
    }
  }
  draw(1)
  assert.ok(tubes.every(obj=>obj.visible) && strips.every(obj=>!obj.visible))
  tubes.forEach((tube,i)=>assert.deepEqual(positions(tube).array,fixed[i]))
}
const tangent=new T.Vector3(-Math.sin(.84),Math.cos(.84)*Math.sin(.78),Math.cos(.84)*Math.cos(.78))
const pin=new T.Vector3().fromBufferAttribute(positions(strips[0]),4)
for (const offset of [0,1e-8,1e-5,.001,.01]) {
  camera.position.copy(pin).addScaledVector(tangent,10)
  camera.position.x+=offset
  draw(0)
  near(edge(strips[0]).length(),.36,1e-5)
}
console.log('Lens and trail geometry passed through a full orbit and tangent view')

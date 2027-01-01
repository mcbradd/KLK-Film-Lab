import * as T from '../vendor/three.js'

const axis = new T.Vector3(0,0,1)
const rad = Math.PI/180
export const tip = new T.Vector3(2.5,0,0)

// Each interval has its own pair of baked vertex poses.
export function keys(angle, steps, t) {
  const segment = Math.min(steps-1,Math.floor(t*steps))
  const delta = angle*rad/steps
  return [segment*delta,(segment+1)*delta,t*steps-segment]
}

export function interpolate(point,[a,b,f]) {
  return point.clone().applyAxisAngle(axis,a).lerp(point.clone().applyAxisAngle(axis,b),f)
}

function tissue(profile, color) {
  const geometry = new T.BufferGeometry()
  const points=[], faces=[], count=64
  const rings=[]
  for(let i=0;i<profile.length-1;i++) {
    const a=profile[i], b=profile[i+1]
    for(let j=0;j<3;j++) rings.push(a.map((v,k)=>v+(b[k]-v)*j/3))
  }
  rings.push(profile.at(-1))
  for (const [x,y,r,w] of rings) {
    const base=points.length/3
    for (let j=0;j<count;j++) {
      const a=2*Math.PI*j/count
      points.push(x,y+r*Math.cos(a),w*Math.sin(a))
      if (!base) continue
      const next=(j+1)%count
      const p=base+j, q=base+next
      if(base>count) faces.push(p-count,q-count,p)
      if(base<(rings.length-1)*count) faces.push(p,q-count,q)
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.61}))
}

function volume(geometry) {
  const pos=geometry.attributes.position, idx=geometry.index
  const a=new T.Vector3(),b=a.clone(),c=a.clone()
  let sum=0
  for(let i=0;i<idx.count;i+=3) {
    a.fromBufferAttribute(pos,idx.getX(i))
    b.fromBufferAttribute(pos,idx.getX(i+1))
    c.fromBufferAttribute(pos,idx.getX(i+2))
    sum+=a.dot(b.cross(c))
  }
  return Math.abs(sum/6)
}

export function model(scene) {
  const skin=0xf4bb91
  const base=tissue([[-2.55,0,0,0],[-2.48,0,.35,.34],[-2.36,0,.47,.45],[-2.04,0,.5,.46],[-1.82,0,.54,.49],[-1.6,0,.51,.46],[-1.36,0,.45,.42],[-.68,0,.43,.4],[-.32,0,.49,.46],[0,0,.52,.48],[.32,0,.39,.34],[.5,0,0,0]],skin)
  const finger=tissue([[-.35,0,0,0],[-.22,0,.29,.31],[0,0,.4,.4],[.2,0,.43,.4],[.5,0,.39,.38],[.9,0,.38,.38],[1.26,0,.4,.4],[1.5,-.02,.45,.43],[1.76,-.05,.51,.45],[2,-.06,.51,.44],[2.16,-.05,.46,.41],[2.3,-.03,.37,.34],[2.42,-.01,.25,.23],[2.48,0,.13,.11],[2.5,0,0,0]],skin)
  const nail=new T.Mesh(new T.SphereGeometry(1,40,24),new T.MeshStandardMaterial({color:0xffe8d8,roughness:.32}))
  nail.geometry.scale(.46,.073,.31).rotateZ(.037).translate(1.93,.414,0)
  const jaws=new T.Group()
  for(const sign of [-1,1]) {
    const lobe=new T.Mesh(new T.SphereGeometry(1,48,32),new T.MeshStandardMaterial({color:sign===1?0xf87552:0x47ccd1,roughness:.5}))
    lobe.scale.set(.78,.46,.69)
    lobe.position.set(1.94,sign*.96,0)
    jaws.add(lobe)
  }
  const line=new T.BufferGeometry()
  line.setAttribute('position',new T.BufferAttribute(new Float32Array(3*13),3))
  const guide=new T.Line(line,new T.LineBasicMaterial({color:0xffee97,depthTest:false}))
  const marks=Array.from({length:13},()=>new T.Mesh(new T.SphereGeometry(.063,14,10),new T.MeshBasicMaterial({color:0xffef94,depthTest:false})))
  const marker=new T.Mesh(new T.SphereGeometry(.096,18,12),new T.MeshBasicMaterial({color:0xffffff,depthTest:false}))
  marks.forEach(mark=>mark.renderOrder=2)
  marker.renderOrder=3
  guide.renderOrder=1
  scene.add(base,finger,nail,jaws,guide,...marks,marker)
  const reference=volume(finger.geometry)
  const meshes=[finger,nail].map(({geometry})=>({geometry,rest:geometry.attributes.position.clone()}))
  const point=new T.Vector3()
  return {finger,marker,marks,update(angle,steps,t) {
    const pair=keys(angle,steps,t)
    for(const {geometry,rest} of meshes) {
      const pos=geometry.attributes.position
      for(let i=0;i<pos.count;i++) {
        point.fromBufferAttribute(rest,i)
        const moved=interpolate(point,pair)
        pos.setXYZ(i,moved.x,moved.y,moved.z)
      }
      pos.needsUpdate=true
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
    }
    jaws.rotation.z=t*angle*rad
    marker.position.copy(interpolate(tip,pair))
    const path=line.attributes.position
    marks.forEach((mark,i)=>{
      mark.visible=i<=steps
      if(mark.visible) {
        mark.position.copy(tip).applyAxisAngle(axis,i*angle*rad/steps)
        path.setXYZ(i,...mark.position.toArray())
      }
    })
    path.needsUpdate=true
    line.setDrawRange(0,steps+1)
    line.computeBoundingSphere()
    return {volume:100*volume(finger.geometry)/reference,radius:100*marker.position.length()/tip.length()}
  }}
}

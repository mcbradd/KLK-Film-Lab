import * as T from '../vendor/three.js'

const slices=56
const axial=new T.Vector3(0,0,1)
const hinge=.55
const height=.44
const spread=1.34
const middle=[
 [-.93,.47,0,0],[-.91,.48,.15,.18],[-.84,.52,.28,.31],[-.72,.54,.366,.39],
 [-.58,.55,.405,.43],[-.38,.53,.445,.46],[-.18,.5,.48,.48],[0,.49,.49,.49],
 [.18,.5,.48,.48],[.38,.53,.445,.46],[.58,.55,.405,.43],[.72,.54,.366,.39],
 [.84,.52,.28,.31],[.91,.48,.15,.18],[.93,.47,0,0]
]
// Distance down from the hinge, inside and outside silhouette, depth radius.
const proximal=[
 [-.42,.56,.56,0],[-.39,.34,.78,.23],[-.32,.21,.88,.33],[-.2,.12,.96,.4],
 [-.07,.058,1.02,.45],[.06,.018,1.06,.48],[.16,.01,1.08,.5],[.29,.008,1.09,.51],
 [.43,.008,1.09,.51],[.61,.008,1.07,.49],[.8,.011,1.03,.47],[1,.018,1.02,.46],
 [1.18,.027,1.04,.48],[1.38,.052,1.06,.49],[1.56,.11,1.03,.46],[1.71,.23,.95,.38],
 [1.84,.4,.78,.2],[1.89,.59,.59,0]
]
const distal=[
 [-.41,.56,.56,0],[-.38,.34,.77,.22],[-.32,.21,.87,.33],[-.2,.12,.94,.4],
 [-.07,.058,.98,.44],[.06,.018,1,.46],[.16,.01,1.02,.47],[.29,.008,1.02,.48],
 [.43,.008,1.01,.48],[.61,.008,1.01,.47],[.8,.011,1.02,.48],[1,.018,1.03,.48],
 [1.18,.027,1.02,.47],[1.35,.055,.99,.44],[1.5,.11,.93,.39],[1.63,.21,.84,.31],
 [1.71,.34,.71,.19],[1.75,.52,.52,0]
]
const subdivisions=3
export const seamIndices=[8*slices*subdivisions,11*slices*subdivisions]

function smoothProfile(profile){
  const rings=[]
  for(let i=0;i<profile.length-1;i++){
    const a=profile[Math.max(0,i-1)]
    const b=profile[i],c=profile[i+1]
    const d=profile[Math.min(profile.length-1,i+2)]
    for(let j=0;j<subdivisions;j++){
      const t=j/subdivisions
      rings.push(b.map((value,k)=>T.MathUtils.lerp(value,c[k],t)+
        .5*t*(1-t)*((1-t)*(2*value-c[k]-a[k])+t*(2*c[k]-value-d[k]))))
    }
  }
  rings.push(profile.at(-1))
  return rings
}

function surface(profile,side,color){
  const points=[],faces=[]
  profile=smoothProfile(profile)
  for(const [d,low,high,depth] of profile){
    const offset=points.length/3
    for(let j=0;j<slices;j++){
      const angle=j*2*Math.PI/slices
      const c=Math.cos(angle),z=depth*Math.sin(angle)
      if(side)points.push(side*(low+(high-low)*(1-c)*.5),height-d,z)
      else points.push(d,low+high*c,z)
      if(!offset)continue
      const p=offset+j,q=offset+(j+1)%slices
      if(offset>slices)faces.push(p-slices,q-slices,p)
      if(offset<(profile.length-1)*slices)faces.push(q-slices,q,p)
    }
  }
  if(side===1)for(let i=0;i<faces.length;i+=3)
    [faces[i],faces[i+1]]=[faces[i+1],faces[i]]
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.58}))
}

export function model(scene){
  const base=surface(proximal,-1,0xff9265)
  const tip=surface(distal,1,0x5bd4ce)
  const bridge=surface(middle,0,0xffcca0)
  const nail=new T.Mesh(new T.SphereGeometry(1,40,24),new T.MeshStandardMaterial({color:0xffefd8,roughness:.3}))
  nail.scale.set(.083,.42,.34)
  nail.position.set(.988,-.69,0)
  nail.rotation.z=-.08
  tip.add(nail)
  scene.add(base,bridge,tip)
  const parts=[base,tip].map(mesh=>({mesh,rest:mesh.geometry.attributes.position.clone()}))
  const landmarks=Array.from({length:4},()=>new T.Mesh(new T.SphereGeometry(.036,12,8),new T.MeshBasicMaterial({color:0xfff2aa,depthTest:false})))
  const lineGeom=new T.BufferGeometry()
  lineGeom.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3))
  const line=new T.LineSegments(lineGeom,new T.LineBasicMaterial({color:0xfff2aa,depthTest:false}))
  line.renderOrder=1
  landmarks.forEach(dot=>dot.renderOrder=2)
  scene.add(line,...landmarks)
  const pivot=new T.Vector3(),point=new T.Vector3()
  return {base,tip,bridge,update(flex,shared){
    for(const {mesh,rest} of parts){
      const side=mesh===base?-1:1
      const pos=mesh.geometry.attributes.position
      // Both poses start with the same rounded pads. Only the tip reaches
      // across the lower gap in the first comparison.
      const initialGap=side===1 ? .28 : .22
      const reach=shared ? initialGap : side===1 ? .10 : 0
      for(let i=0;i<rest.count;i++){
        point.fromBufferAttribute(rest,i)
        const d=height-point.y
        const weight=T.MathUtils.smoothstep(d,.43,1.05)
        const inner=1-T.MathUtils.smoothstep(Math.abs(point.x),.06,.96)
        point.x+=side*(initialGap-reach*flex)*weight*inner
        pos.setXYZ(i,point.x,point.y,point.z)
      }
      pos.needsUpdate=true
      mesh.geometry.computeVertexNormals()
      mesh.geometry.computeBoundingSphere()
      mesh.rotation.z=side*spread*(1-flex)
      pivot.set(side*hinge,height,0)
      mesh.position.copy(pivot).sub(point.copy(pivot).applyAxisAngle(axial,mesh.rotation.z))
    }
    const points=lineGeom.attributes.position
    for(let i=0;i<4;i++){
      const mesh=i%2?tip:base
      const p=landmarks[i].position.fromBufferAttribute(mesh.geometry.attributes.position,seamIndices[i<2?0:1])
      mesh.localToWorld(p)
      points.setXYZ(i,p.x,p.y,p.z)
    }
    points.needsUpdate=true
    lineGeom.computeBoundingSphere()
    const upper=landmarks[0].position.distanceTo(landmarks[1].position)
    const lower=landmarks[2].position.distanceTo(landmarks[3].position)
    return {upper,lower}
  }}
}

import * as T from '../vendor/three.js'
import {topology,normals,count,sections,bands,ribs} from './fan.mjs'

export function model(scene){
  const indices=topology()
  const positions=new Float32Array(count*3)
  const normal=positions.slice()
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(indices,1))
  geo.setAttribute('position',new T.BufferAttribute(positions,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3))
  const color=[]
  for(let j=0;j<=bands;j++){
    for(let i=0;i<=sections;i++){
      const c=new T.Color(0x14618e).lerp(new T.Color(0x6ed9ce),j/bands)
      if(j===bands || j===bands-1 || j===0 || i===0 || i===sections)c.set(0xf9bd66)
      color.push(...c.toArray())
    }
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  const satin=new T.Mesh(geo,new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.14
  }))
  satin.frustumCulled=false
  scene.add(satin)
  const brass=new T.MeshStandardMaterial({color:0xffbd68,metalness:.33,roughness:.32})
  const tube=new T.CylinderGeometry(.014,.014,1,8)
  const bars=new T.InstancedMesh(tube,brass,(ribs+1)*bands)
  bars.frustumCulled=false
  scene.add(bars)
  const end=new T.Mesh(new T.SphereGeometry(1,24,16),brass)
  end.scale.set(.29,.29,.13)
  const pin=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshStandardMaterial({color:0x365675,roughness:.4,metalness:.58}))
  pin.scale.set(.18,.18,.069)
  pin.position.z=.104
  scene.add(end,pin)
  const a=new T.Vector3(),b=a.clone(),axis=new T.Vector3(0,1,0)
  const bar=new T.Object3D()
  return {positions,refresh(){
    normals(positions,indices,normal)
    geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true
    let k=0
    for(let i=0;i<=sections;i+=sections/ribs){
      for(let j=0;j<bands;j++){
        const offset=3*(j*(sections+1)+i)
        a.fromArray(positions,offset)
        b.fromArray(positions,offset+3*(sections+1))
        bar.position.copy(a).lerp(b,.5)
        bar.scale.y=a.distanceTo(b)+.012
        bar.quaternion.setFromUnitVectors(axis,b.sub(a).normalize())
        bar.updateMatrix()
        bars.setMatrixAt(k++,bar.matrix)
      }
    }
    bars.instanceMatrix.needsUpdate=true
  }}
}

import * as T from '../vendor/three.js'

const tau=Math.PI*2
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const metal=color=>new T.MeshStandardMaterial({color,roughness:.26,metalness:.78})
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false})
function mesh(parent,geometry,material){
  const part=new T.Mesh(geometry,material)
  parent.add(part)
  return part
}

function engine(root){
  const gold=metal(0xffbc6e), ink=metal(0x15203a), pearl=light(0xffe7b8)
  const rotor=new T.Group()
  root.add(rotor)
  mesh(rotor,new T.SphereGeometry(.84,48,32),ink)
  const facets=mesh(rotor,new T.IcosahedronGeometry(.91,1),new T.MeshStandardMaterial({
    color:0x103550,emissive:0x051325,flatShading:true,metalness:.51,roughness:.23
  }))
  const edge=new T.LineSegments(new T.EdgesGeometry(facets.geometry),new T.LineBasicMaterial({color:0x3a6c80}))
  rotor.add(edge)
  for(const [x,y] of [[.54,-.28],[-.36,1.22],[1.44,-.34]]){
    const band=new T.Group()
    band.rotation.set(x,y,0)
    rotor.add(band)
    for(const [r,w,m] of [[.95,.052,ink],[.973,.019,gold],[.934,.009,pearl]]){
      mesh(band,new T.TorusGeometry(r,w,12,96),m)
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8
      const pin=mesh(band,new T.OctahedronGeometry(.074),gold)
      pin.position.set(.99*Math.cos(a),.99*Math.sin(a),0)
      pin.rotation.z=a
      pin.scale.set(1.35,.62,1)
    }
  }
  for(const z of [-1,1]){
    const bezel=new T.Group()
    bezel.position.z=z*.83
    rotor.add(bezel)
    for(const [r,w,m] of [[.42,.05,ink],[.435,.022,gold],[.348,.028,pearl],[.287,.018,gold]]){
      mesh(bezel,new T.TorusGeometry(r,w,12,72),m)
    }
    const eye=mesh(bezel,new T.OctahedronGeometry(.28,1),metal(0xff8833))
    eye.scale.z=.72
    mesh(bezel,new T.OctahedronGeometry(.135),pearl).position.z=.13*z
  }
  return rotor
}

// A tilted circular rail has an analytic, view-independent radial frame.
function orbit(a,r,tilt){
  const s=Math.sin(a)
  return vec(r*Math.cos(a),r*s*Math.sin(tilt),r*s*Math.cos(tilt))
}

const count=150
function surface(root,sides,glow,hot){
  const strip=sides===9
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(3*sides*count),3)
  const colors=new T.BufferAttribute(new Float32Array(3*sides*count),3)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('color',colors)
  const indices=[]
  for(let i=1;i<count;i++)for(let j=0;j<(strip?sides-1:sides);j++){
    const a=i*sides+j, b=i*sides+(j+1)%sides
    indices.push(a-sides,b-sides,a,a,b-sides,b)
  }
  geometry.setIndex(indices)
  const material=new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,toneMapped:false,transparent:glow,
    depthWrite:!glow,blending:glow?T.AdditiveBlending:T.NormalBlending,opacity:glow?.095:1
  })
  const part=mesh(root,geometry,material)
  part.frustumCulled=false
  part.name=glow?'halo':strip?'strip':'tube'
  const tint=new T.Color(hot?0xff9525:0x11edee)
  const white=new T.Color(hot?0xfff9c0:0xcaffff)
  const vertex=vec(), color=new T.Color()
  return function(samples,facing,phase){
    part.visible=strip===facing
    if(!part.visible)return
    for(let i=0;i<count;i++){
      const {center,radial,side,normal,width,u}=samples[i]
      const pulse=.66+.34*Math.cos(tau*(u*2-phase))
      for(let j=0;j<sides;j++){
        const k=i*sides+j, angle=tau*j/sides
        const x=strip?2*j/(sides-1)-1:Math.cos(angle)
        const y=strip?0:Math.sin(angle)
        vertex.copy(center).addScaledVector(strip?side:radial,width*x*(glow?2.1:1))
        vertex.addScaledVector(normal,width*y*(glow?2.1:1))
        positions.setXYZ(k,vertex.x,vertex.y,vertex.z)
        const shine=strip?Math.pow(1-Math.abs(x),3):Math.abs(y)**5
        color.copy(tint).lerp(white,glow?0:.1+pulse**5*.4+.52*shine).multiplyScalar(.52+.48*pulse)
        colors.setXYZ(k,color.r,color.g,color.b)
      }
    }
    positions.needsUpdate=colors.needsUpdate=true
  }
}

function stream(root,hot){
  const tilt=hot?-.58:.78, radius=hot?1.96:2.29
  const width=hot?.092:.18
  const section=new T.Group()
  root.add(section)
  const gold=light(0xffbe57), white=light(0xf7ffff)
  if(!hot){
    // The outer broken circle and its diamond are fixed to the rail.
    for(let i=0;i<12;i++){
      const dash=mesh(section,new T.TorusGeometry(.46,.022,6,6,.34),gold)
      dash.rotation.z=i*tau/12
    }
    mesh(section,new T.OctahedronGeometry(.098),gold).position.x=.46
  }
  // The main section is an enlarged witness just in front of the trail.
  // Its dark backing separates the cross-section from the luminous stream.
  if(!hot){
    const backing=mesh(section,new T.CircleGeometry(.423,48),light(0x102138))
    backing.position.z=.024
  }
  const cap=mesh(section,new T.CylinderGeometry(.18,.18,.024,16),white)
  cap.rotation.x=Math.PI/2
  cap.position.z=hot?0:.045
  const cut=mesh(section,new T.BoxGeometry(.36,.035,.024),white)
  if(!hot){
    cut.position.z=.045
    for(const sign of [-1,1]){
      const tip=mesh(cut,new T.OctahedronGeometry(.039),white)
      tip.position.x=sign*.18
    }
  }
  const draw=[
    surface(root,9,false,hot),surface(root,16,false,hot),
    surface(root,9,true,hot),surface(root,16,true,hot)
  ]
  const filaments=new T.Group()
  root.add(filaments)
  for(let k=0;k<3;k++){
    const arc=(hot?3.82:4.42)-k*.56
    const geometry=new T.TorusGeometry(radius+.16+k*.063,.008+k*.003,6,130,arc)
    const line=mesh(filaments,geometry,light(hot?0xffbb65:0x77faff))
    line.rotation.z=(hot?.55:.19)+k*.17
    line.position.z=-.038*k
  }
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),light(hot?0xffcf78:0x91ffff),84)
  root.add(sparks)
  sparks.frustumCulled=false
  const matrix=new T.Matrix4()
  const samples=Array.from({length:count},(_,i)=>({
    center:vec(),side:vec(),radial:vec(),normal:vec(),tangent:vec(),u:i/(count-1)
  }))
  return (phase,facing,camera)=>{
    const head=(hot?3.83:.84)+tau*phase
    filaments.rotation.set(Math.PI/2-tilt,0,head-5.1)
    let previous
    for(const point of samples){
      const {center,side,radial,tangent,normal,u}=point
      const angle=head-u*(hot?4.42:5.24)
      radial.copy(orbit(angle,1,tilt))
      tangent.copy(orbit(angle+tau/4,1,tilt))
      normal.crossVectors(tangent,radial)
      center.copy(radial).multiplyScalar(radius)
      point.width=width*(.018+.982*Math.pow(1-u,.62))
      side.subVectors(camera.position,center).normalize().cross(tangent)
      // A view along the tangent has no unique facing edge. Use the rail frame.
      if(side.lengthSq()<.000001)side.copy(radial)
      side.normalize()
      if(previous&&previous.dot(side)<0)side.negate()
      previous=side
    }
    const {center,radial,tangent,normal,side}=samples[0]
    section.position.copy(center)
    section.quaternion.setFromRotationMatrix(matrix.makeBasis(radial,normal,tangent))
    cap.visible=!facing
    cap.scale.setScalar(hot?width/.18:1.64)
    cut.visible=facing
    cut.scale.setScalar(hot?width/.18:1.86)
    cut.rotation.z=Math.atan2(side.dot(normal),side.dot(radial))
    for(const render of draw)render(samples,facing,phase)
    for(let i=0;i<sparks.count;i++){
      const u=(i*.61803399+phase+1)%1
      const p=samples[Math.floor(u*count)]
      const size=(.009+.021*Math.sin(i*6.17)**2)*Math.sin(Math.PI*u)
      const offset=Math.sin(i*16.35)*(.2+.28*u)
      const pos=vec().copy(p.center).addScaledVector(p.radial,offset)
      pos.addScaledVector(p.normal,.135*Math.cos(i*11.8))
      matrix.makeScale(size,size,size).setPosition(pos)
      sparks.setMatrixAt(i,matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
  }
}

export function create({root}){
  const core=engine(root)
  const streams=[stream(root,false),stream(root,true)]
  return {
    dispose(){
      root.traverse(part=>{if(part.isInstancedMesh)part.dispose()})
    },
    width:6.2,height:5.7,yaw:-.15,pitch:.27,phase:.5,
    update({t,value,camera}){
      const phase=t-.5
      core.rotation.set(.12+.24*Math.sin(tau*phase),-.2+tau*phase,-.27)
      for(const render of streams)render(phase,value<.5,camera)
    }
  }
}

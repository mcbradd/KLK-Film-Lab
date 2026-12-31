import * as T from '../vendor/three.js'
const PI=Math.PI
const vec=(...args)=>new T.Vector3(...args)
function mesh(parent,geo,mat,x=0,y=0,z=0){
  const obj=new T.Mesh(geo,mat)
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
const alloy=(color,metalness=.78,roughness=.27)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
function post(group,x,y,z,r,h,mat) {
  const body=mesh(group,new T.CylinderGeometry(r,r,h,36),mat,x,y,z)
  body.rotation.x=PI/2
  return body
}
function ring(group,x,y,z,r,w,mat) {
  return mesh(group,new T.TorusGeometry(r,w,10,64),mat,x,y,z)
}
// Loft a curved blade around a swept spine. The cross-section includes the
// bevel, a raised flute, a recessed line and the thin back of the feather.
function vane(parent,start,bend,end,half,finish,rim,spine,groove,depth){
  const curve=new T.QuadraticBezierCurve3(vec(...start),vec(...bend),vec(...end))
  const profile=[[-1,0],[-.865,.22],[-.14,.42],[-.06,.7],[.04,.76],[.12,.49],[.67,.3],[.74,.19],[.8,.25],[.879,.16],[1,0],[.76,-.2],[0,-.35],[-.8,-.2],[-1,0]]
  const positions=[],indices=[],n=25
  // A separate vertex strip per face keeps the metal facets crisp.
  const geometry=new T.BufferGeometry()
  for(let j=0;j<profile.length-1;j++){
    const offset=indices.length
    for(let i=0;i<=n;i++){
      const t=i/n, p=curve.getPoint(t), v=curve.getTangent(t)
      const w=half*(.32+.68*Math.pow(Math.sin(PI*Math.pow(t,.81)),.6))*(1-Math.pow(t,4))+.002
      for(const [a,b] of profile.slice(j,j+2)) {
        positions.push(p.x-v.y*a*w,p.y+v.x*a*w,p.z+(b+.26*a)*w*depth)
      }
      const k=positions.length/3-2
      if(i<n)indices.push(k,k+2,k+1,k+1,k+2,k+3)
    }
    geometry.addGroup(offset,indices.length-offset,[1,0,0,2,0,0,3,3,0,1,1,0,0,1][j])
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return mesh(parent,geometry,[finish,rim,spine,groove])
}
// Bake static parts into one indexed mesh per finish in each movable group.
function batch(group){
  const layers=new Map()
  for(const mesh of [...group.children]){
    if(!mesh.isMesh)continue
    mesh.updateMatrix()
    const geo=mesh.geometry
    geo.applyMatrix4(mesh.matrix)
    const index=geo.index?.array
    const parts=geo.groups.length && Array.isArray(mesh.material)?geo.groups:
      [{start:0,count:index?.length??geo.attributes.position.count,materialIndex:0}]
    for(const {start,count,materialIndex} of parts){
      const mat=Array.isArray(mesh.material)?mesh.material[materialIndex]:mesh.material
      if(!layers.has(mat))layers.set(mat,{points:[],normals:[],indices:[]})
      const dst=layers.get(mat), remap=new Map()
      for(let n=start;n<start+count;n++){
        const a=index?index[n]:n
        if(!remap.has(a)){
          remap.set(a,dst.points.length/3)
          for(let j=a*3;j<a*3+3;j++){
            dst.points.push(geo.attributes.position.array[j])
            dst.normals.push(geo.attributes.normal.array[j])
          }
        }
        dst.indices.push(remap.get(a))
      }
    }
    group.remove(mesh)
    geo.dispose()
  }
  for(const [mat,{points,normals,indices}] of layers){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geo.setIndex(indices)
    mesh(group,geo,mat)
  }
}
export function create({root,id}){
  const gold=alloy(0xfaba71,.91,.23),copper=alloy(0xc06439), ink=alloy(0x182139),black=alloy(0x111323)
  const bright=alloy(0xffe5c2,.87,.2),pearl=alloy(0xece5de,.63,.21)
  const red=alloy(0xbd1929,.58,.25),ruby=alloy(0x700c28,.52,.32),wine=alloy(0x450e22,.61,.3)
  const rim=alloy(0x412331,.65,.36),trim=alloy(0x76432a)
  const hot=new T.MeshBasicMaterial({color:0xffc688})
  const body=new T.Group()
  root.add(body)
  // The gold wire is fixed to the bevel. A second term catches light
  // at grazing angles and travels over the surfaces as the viewer turns.
  const amount={value:0}
  for(const mat of [ink,red,ruby,wine,pearl]){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.accent=amount
      shader.fragmentShader='uniform float accent;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
        float grazing=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.2);
        outgoingLight+=accent*vec3(1.,.24,.044)*grazing*1.4;
        // The last fifth broadens the grazing band into the recessed channels.
        float spill = smoothstep(.8,1.,accent);
        outgoingLight+=spill*vec3(3.5,1.12,.35)*pow(grazing,.32);
        #include <opaque_fragment>`)
    }
  }
  if(id==='light')body.scale.x=1.13
  const banks=[]
  for(const side of [-1,1]){
    const half=new T.Group()
    half.scale.x=side
    body.add(half)
    // Three independent banks and a fixed pin. Roots coincide until the user offsets them.
    for(let b=0;b<3;b++){
      const bank=new T.Group()
      bank.position.set(.53,.03,0)
      half.add(bank)
      banks.push({bank,b})
      const length=[4.0,3.53,2.65][b], count=[10,8,6][b]
      for(let i=0;i<count;i++){
        const u=i/(count-1)
        const x=length*(1-.53*Math.pow(u,1.72))-.53
        const y=2.14-b*.16-u*(3.95-b*.47)+.1*Math.cos(u*PI)
        const z=.055*b-i*.064
        const reach=1-b*.14
        const finish=b===0?(i<2?pearl:i<6?red:ruby):b===1?(i<2?bright:i<5?wine:ruby):(i===0?pearl:ink)
        vane(bank,[0,.02,z*.07],[reach*(1.95+.57*u),.3-u*1.15+.42*b,z-.22],[x,y,z-.24*b],.36-b*.04,
              finish,rim,b===0?copper:trim,black,.68)
      }
      // Each fan carries a braced shoulder shell and a pierced bearing.
      post(bank,0,0,.013,.31-.02*b,.14,ink)
      ring(bank,0,0,.1,.232,.035,gold)
      ring(bank,0,0,-.08,.235,.033,copper)
    }
    for(let i=0;i<5;i++){
      const u=i/4
      vane(half,[.25,-.03,.19],[.72+u*.3,.5-.56*u,.43],[1.72-u*.87,1.09-u*2.12,.31-i*.025],.194, i%2===0?gold:ink,trim,bright,black,1)
    }
    post(half,.53,.03,.01,.125,.86,gold)
    for(const dir of [-1,1]){
      post(half,.53,.03,dir*.43,.155,.08,ink)
      ring(half,.53,.03,dir*.475,.117,.019,bright)
      post(half,.53,.03,dir*.48,.073,.054,hot)
    }
  }
  // Double-sided watchwork at the center.
  post(body,0,0,0,.49,.87,black)
  for(const sign of [-1,1]){
    const face=new T.Group()
    body.add(face)
    face.rotation.y=sign===1?0:PI
    for(const [r,z,t,mat] of [[.49,.36,.043,copper],[.445,.424,.024,gold],[.36,.446,.046,bright],[.29,.47,.024,ink],[.248,.495,.017,hot]])ring(face,0,0,z,r,t,mat)
    for(let i=0;i<24;i++){
      const a=2*PI*i/24
      const tick=mesh(face,new T.BoxGeometry(.026,i%3?.042:.078,.028),gold,.405*Math.sin(a),.405*Math.cos(a),.456)
      tick.rotation.z=-a
    }
    const eye=mesh(face,new T.OctahedronGeometry(.24,1),red,0,0,.49)
    eye.scale.set(.9,1,.72)
    mesh(face,new T.OctahedronGeometry(.08),hot,0,0,.655)
    if(sign===1)for(const s of [-1,1]){
      const gem=mesh(face,new T.OctahedronGeometry(.165),gold,0,s*.595,0)
      gem.scale.set(.95,1.65,.76)
    }
  }
  const parts=[]
  body.traverse(node=>{if(node.isGroup)parts.push(node)})
  parts.forEach(batch)
  return {
    width:id==='fold'?11.6:9.87,height:id==='fold'?7.3:5.98, pitch:.09,yaw:id==='fold'?1.34:-.26,phase:.5,
    update({t,value}){
      const fold=id==='fold', light=fold?.46:value
      amount.value=light
      rim.emissive.setRGB(1,.245,.04).multiplyScalar(light*3.9)
      trim.emissive.setRGB(1,.215,.04).multiplyScalar(light*1.10)
      body.position.y=-.48-.27*(1+Math.cos(2*PI*t))*.5
      for(const {bank,b} of banks){
        const pulse=(1+Math.cos(2*PI*t))*.5
        bank.rotation.z=(.12-b*.112)+(fold?.34:.19)*pulse*(1-b*.21)
        bank.rotation.y=(.11-b*.084)+pulse*(.12+b*.08)
        bank.position.z=(b-1)*.165+(fold?-value*(1.17+b*.29):0)
      }
    }
  }
}

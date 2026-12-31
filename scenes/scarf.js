import * as T from '../vendor/three.js'

const turn=2*Math.PI

function silk(){
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=512
  const c=canvas.getContext('2d')
  const gold='#ffc764',ivory='#ffeace',red='#ce102c',wine='#600d24'
  c.fillStyle=red
  c.fillRect(0,0,2048,512)
  c.translate(0,256)
  function diamond(x,y,w,h,color){
    c.fillStyle=color
    c.beginPath()
    c.moveTo(x,y-h)
    c.lineTo(x+w,y)
    c.lineTo(x,y+h)
    c.lineTo(x-w,y)
    c.fill()
  }
  for(let i=0;i<2;i++){
    c.scale(1,-1)
    for(const [y,w,color] of [[240,16,gold],[224,16,wine],[206,14,ivory],[189,4,gold],[146,4,gold]]){
      c.fillStyle=color
      c.fillRect(0,y,2048,w)
    }
    for(let x=0;x<2048;x+=24){
      diamond(x,170,11,15,gold)
      diamond(x,170,5,8,wine)
      diamond(x,232,7,6,gold)
    }
    for(let x=92;x<2048;x+=220){
      diamond(x,0,57,129,gold)
      diamond(x,0,50,111,wine)
      diamond(x,0,34,87,red)
      diamond(x,0,25,63,ivory)
      diamond(x,0,19,46,gold)
      for(const side of [-1,1]){
        diamond(x+side*63,0,40,22,gold)
        diamond(x+side*63,0,26,12,wine)
        diamond(x+side*57,58,15,29,gold)
        diamond(x+side*57,58,7,16,red)
      }
      diamond(x+110,0,9,27,ivory)
    }
  }
  for(const [x,w,color] of [[2019,29,gold],[2006,13,wine],[1995,11,ivory],[1987,5,gold],[1963,6,gold]]){
    c.fillStyle=color
    c.fillRect(x,-256,w,512)
  }
  for(let y=-216;y<235;y+=24){
    diamond(1978,y,10,11,gold)
    diamond(1978,y,4,6,wine)
  }
  // Crossed threads in the warp and weft.
  c.globalAlpha=.14
  c.fillStyle=wine
  for(let x=0;x<2048;x+=4)c.fillRect(x,-256,2,512)
  c.fillStyle=ivory
  for(let y=-256;y<256;y+=4)c.fillRect(0,y,2048,1)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

function mount(root){
  const metal=(color,roughness=.28)=>new T.MeshStandardMaterial({color,roughness,metalness:.8})
  const gold=metal(0xf8af62),bright=metal(0xffe0aa),ink=metal(0x141a36)
  const dark=metal(0x281d34),blue=metal(0x2b5081)
  const star=metal(0xff6442,.17)
  const assembly=new T.Group()
  root.add(assembly)
  assembly.position.set(-2.4,.55,-.4)
  function add(geo,mat,x,y,z){
    const obj=new T.Mesh(geo,mat)
    obj.position.set(x,y,z)
    assembly.add(obj)
    return obj
  }
  // Stacked elliptical pauldron with a recessed lining.
  const shell=new T.Group()
  assembly.add(shell)
  shell.position.set(-.34,-.58,-.35)
  shell.rotation.z=.25
  function plate(r,h,y,material){
    const profile=[
      [0,0],[r*.95,0],[r,.035],[r,.09],[r*.94,.14],[r*.82,.26],
      [r*.6,.36],[r*.3,.425],[0,.44]
    ].map(([x,z])=>new T.Vector2(x,z*h))
    const dome=new T.Mesh(new T.LatheGeometry(profile,72),material)
    dome.position.y=y
    dome.scale.z=.82
    shell.add(dome)
  }
  plate(1.05,1.8,-1.12,dark)
  plate(1.13,1.7,-.97,gold)
  plate(1.16,1.6,-.9,ink)
  plate(1.22,1.6,-.66,gold)
  plate(1.24,1.6,-.6,blue)
  plate(1.29,1.6,-.36,gold)
  plate(1.32,1.6,-.3,ink)
  plate(1.36,1.8,-.04,bright)
  plate(1.37,1.8,.026,blue)
  plate(1.16,1.9,.23,ink)
  plate(.89,1.9,.33,gold)
  plate(.84,1.9,.38,blue)
  const rivet=new T.SphereGeometry(.053,12,8)
  for(let i=0;i<28;i++){
    const angle=turn*i/28
    const stud=new T.Mesh(rivet,bright)
    stud.position.set(1.297*Math.sin(angle),.135,1.065*Math.cos(angle))
    shell.add(stud)
  }
  // The clasp spans the gathered fabric and screws into the shoulder.
  function post(r,h,z,mat){
    add(new T.CylinderGeometry(r,r,h,48),mat,0,0,z).rotation.x=Math.PI/2
  }
  post(.24,.67,.52,gold)
  post(.44,.13,.82,dark)
  post(.385,.12,.89,gold)
  post(.315,.105,.962,ink)
  for(const [r,w,z,m] of [[.43,.039,.857,bright],[.309,.029,1.006,bright],[.189,.021,1.028,gold]]){
    add(new T.TorusGeometry(r,w,10,64),m,0,0,z)
  }
  const point=new T.OctahedronGeometry(.112)
  for(let i=0;i<8;i++){
    const a=i*turn/8
    const ray=add(point,i%2?gold:bright,.223*Math.sin(a),.223*Math.cos(a),1.055)
    ray.scale.set(.56,i%2?.85:1.65,.46)
    ray.rotation.z=-a
  }
  const gem=add(new T.OctahedronGeometry(.184,1),star,0,0,1.076)
  gem.scale.z=.79
}

export function create({root}){
  mount(root)
  const cloth=new T.MeshPhysicalMaterial({
    map:silk(),side:T.DoubleSide,roughness:.41,metalness:.18,
    sheen:.7,sheenRoughness:.48,sheenColor:0xffb68a
  })
  const length=144,across=32
  const sheet=new T.PlaneGeometry(1,1,length,across)
  const vertices=sheet.attributes.position
  vertices.setUsage(T.DynamicDrawUsage)
  const ribbon=new T.Mesh(sheet,cloth)
  ribbon.frustumCulled=false
  root.add(ribbon)
  return {
    width:9.5,height:5.9,yaw:-.12,pitch:.12,phase:.25,
    update({t,value}){
      // Integrate the tangent from the fixed pin. The crest travels outwards.
      let x=-2.4,y=.55,z=.51
      for(let i=0;i<=length;i++){
        const u=i/length
        const wave=turn*(1.38*u-t)
        const lift=value*(.5+.5*Math.sin(u*Math.PI*.5))*Math.min(1,10*u)
        const angle=-.29-.31*u+lift*(.62+.51*Math.cos(wave))
        const turnOut=.19*Math.sin(wave)+value*.25*Math.sin(wave)
        const twist=.28+.58*Math.sin(wave-.67)*lift
        const breadth=.16+.71*Math.sin(Math.PI*.5*Math.min(1,4*u))
        for(let j=0;j<=across;j++){
          const v=1-2*j/across
          const span=v*breadth
          const pleat=(.092*Math.cos(7*v+1.8*u)+.08*Math.sin(4*v-wave))*Math.min(1,10*u)
          const side=span*Math.cos(twist)-pleat*Math.sin(twist)
          const depth=span*Math.sin(twist)+pleat*Math.cos(twist)
          const notch=.4*(1-Math.abs(v))*Math.pow(u,5)
          vertices.setXYZ(j*(length+1)+i,
            x-side*Math.sin(angle)-notch*Math.cos(angle),
            y+side*Math.cos(angle)-notch*Math.sin(angle),
            z+depth-notch*Math.sin(turnOut))
        }
        const step=6.15/length
        x+=step*Math.cos(angle)*Math.cos(turnOut)
        y+=step*Math.sin(angle)*Math.cos(turnOut)
        z+=step*Math.sin(turnOut)
      }
      vertices.needsUpdate=true
      sheet.computeVertexNormals()
    }
  }
}

import * as T from '../vendor/three.js'

const turn=2*Math.PI

// Draw the relief as a height field. Only its gradients go to the shader.
function relief(){
  const size=1024
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  c.translate(size/2,size/2)
  c.fillStyle='#202020'
  c.fillRect(-512,-512,size,size)
  const ink=(v)=>'rgb('+[v,v,v].join(',')+')'
  function line(path,width,height,fill=false){
    const shape=new Path2D(path)
    c.strokeStyle=c.fillStyle=ink(height)
    c.lineWidth=width
    if(fill)c.fill(shape)
    else c.stroke(shape)
  }
  function bead(x,y,r,h){
    c.fillStyle=ink(h)
    c.beginPath()
    c.arc(x,y,r,0,turn)
    c.fill()
  }
  c.lineCap='round'
  c.lineJoin='round'
  for(let i=0;i<96;i++){
    c.rotate(turn/96)
    line('M0 -235 Q-51 -370 0 -489',4,54)
    line('M0 -235 Q51 -370 0 -489',4,54)
  }
  for(let i=0;i<24;i++){
    c.rotate(turn/24)
    line('M0 -492 Q-34 -446 0 -406 Q34 -446 0 -492',6,116,true)
    line('M0 -487 L0 -420',6,54)
    bead(0,-392,7,155)
  }
  for(const r of [499,481,370]){
    c.beginPath()
    c.arc(0,0,r,0,turn)
    c.strokeStyle=ink(130)
    c.lineWidth=5
    c.stroke()
  }
  // Crescent and the compass points below its reflection.
  line('M-97 -309 C-105 -152 105 -152 97 -309 C168 -132 -168 -132 -97 -309',1,235,true)
  for(const direction of [1,-1]){
    c.save()
    c.scale(direction,1)
    line('M0 -369 Q7 -328 39 -319 Q8 -316 0 -270',1,197,true)
    for(let i=0;i<5;i++)bead(45+i*22,-340+i*6,7-i,165)
    line('M14 255 Q83 226 162 277 Q207 301 250 240 Q192 331 139 301 Q96 273 14 255',1,165,true)
    line('M12 290 Q60 281 116 318 Q140 337 163 322',7,119)
    line('M19 346 Q23 301 75 317 L51 328 Q21 336 19 346',1,196,true)
    c.restore()
  }
  // A pair of engraved wings with a raised border and recessed veins.
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    const lower='M10 12 C149 -3 279 17 282 111 C287 184 236 191 216 232 Q181 303 125 216 C72 154 50 91 10 12Z'
    const upper='M12 2 Q63 -130 151 -143 C211 -150 315 -203 359 -191 Q373 -172 337 -93 C309 -38 304 31 247 37 Q123 16 12 2Z'
    for(const shape of [lower,upper]){
      line(shape,19,15)
      line(shape,1,143,true)
      line(shape,9,219)
    }
    for(let i=0;i<6;i++){
      const x=67+26*i
      line('M18 34 Q'+x+' '+(74-7*i)+' '+(x+57)+' '+(202-23*i),7,49)
    }
    for(let i=0;i<5;i++){
      line('M20 1 Q'+(90+36*i)+' '+(-20-17*i)+' '+(145+46*i)+' '+(-119+12*i),7,46)
    }
    line('M32 -10 Q114 -88 222 -107 Q304 -114 346 -177',8,212)
    line('M38 4 Q185 -41 250 10',6,51)
    for(const [x,y,r] of [[190,-69,35],[221,106,26]]){
      bead(x,y,r+9,69)
      bead(x,y,r+4,209)
      bead(x,y,r-4,65)
      bead(x,y,r-11,218)
      bead(x-4,y-5,6,251)
    }
    for(let i=0;i<9;i++){
      bead(135+i*20,-117-i*6,5,232)
      bead(103+i*16,152+70*Math.sin(i*.42)-i*9,5,225)
    }
    line('M8 -75 Q22 -151 82 -149 Q105 -147 123 -164',6,211)
    bead(123,-164,9,220)
    c.restore()
  }
  line('M0 240 Q-48 138 -22 27 Q-45 -18 -13 -52 L13 -52 Q45 -18 22 27 Q48 138 0 240Z',1,222,true)
  bead(0,-63,21,242)
  for(let i=0;i<7;i++){
    const y=40+25*i
    line('M-19 '+y+' Q0 '+(y+16)+' 19 '+y,6,81)
  }
  const smooth=document.createElement('canvas')
  smooth.width=smooth.height=size
  const blur=smooth.getContext('2d')
  blur.filter='blur(2px)'
  blur.drawImage(canvas,0,0)
  const height=blur.getImageData(0,0,size,size).data
  const normals=new Uint8Array(height.length)
  for(let i=0;i<height.length;i+=4){
    const dx=(height[i-4]-height[i+4])*.013||0
    const dy=(height[i+4*size]-height[i-4*size])*.013||0
    const factor=127/Math.hypot(1,dx,dy)
    normals.set([128+factor*dx,128+factor*dy,128+factor,255],i)
  }
  const map=new T.DataTexture(normals,size,size)
  map.flipY=true
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function create({root}){
  const alloy=(color,metalness=.86,roughness=.24)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const gold=alloy(0xf8b458),lightGold=alloy(0xffe3a1),dark=alloy(0x50241b)
  const enamel=alloy(0x00686e,.45,.21),blue=alloy(0x0dbabb,.52,.15)
  const field=alloy(0xd9944a,.88,.32)
  field.normalMap=relief()
  function add(geometry,material,x=0,y=0,z=0){
    const piece=new T.Mesh(geometry,material)
    root.add(piece)
    piece.position.set(x,y,z)
    return piece
  }
  function disk(radius,depth,z,material){
    add(new T.CylinderGeometry(radius,radius,depth,128),material,0,0,z).rotation.x=Math.PI/2
  }
  disk(2.39,.32,0,dark)
  disk(2.33,.36,0,enamel)
  const jewel=new T.OctahedronGeometry(.123,1)
  const stud=new T.SphereGeometry(.041,12,8)
  const bead=new T.SphereGeometry(.035,12,8)
  // Batch the fixed inlays by geometry and finish, including both faces.
  const batches=[]
  function inlay(geometry,material,count){
    const group=new T.InstancedMesh(geometry,material,count)
    root.add(group)
    batches.push(group)
    const stamp=new T.Object3D()
    let index=0
    return (x,y,z,angle=0)=>{
      stamp.position.set(x,y,z)
      stamp.rotation.z=angle
      stamp.updateMatrix()
      group.setMatrixAt(index++,stamp.matrix)
    }
  }
  const pearls=inlay(bead,gold,144)
  const studs=inlay(stud,lightGold,24)
  const stones=inlay(jewel.scale(.94,1.25,.73),blue,24)
  const settings=inlay(new T.TorusGeometry(.135,.027,8,24),lightGold,24)
  const marks=inlay(new T.OctahedronGeometry(.054).scale(.6,1.6,.45),gold,96)
  for(const side of [1,-1]){
    const face=add(new T.CircleGeometry(1.76,128),field,0,0,.184*side)
    if(side<0)face.rotation.y=Math.PI
    for(const [r,w,z,mat] of [[2.39,.045,.146,gold],[2.31,.031,.184,lightGold],[2.25,.018,.184,gold],[1.85,.054,.188,gold],[1.76,.025,.201,lightGold]]){
      add(new T.TorusGeometry(r,w,10,144),mat,0,0,z*side)
    }
    for(let i=0;i<72;i++){
      const angle=i*turn/72
      const x=Math.sin(angle),y=Math.cos(angle)
      pearls(1.93*x,1.93*y,.192*side)
      if(i%6===0){
        stones(2.093*x,2.093*y,.245*side,-angle)
        settings(2.093*x,2.093*y,.21*side)
      }else if(i%6===3){
        studs(2.09*x,2.09*y,.203*side)
      }else{
        marks(2.09*x,2.09*y,.193*side,-angle)
      }
    }
  }
  const lamps=[1,-1].map(()=>new T.PointLight(0xffeddd,31))
  root.add(...lamps)
  return {
    width:5.48,height:5.28,yaw:-.21,pitch:.12,phase:.13,
    dispose(){
      for(const batch of batches)batch.dispose()
    },
    update({t,value}){
      field.normalScale.setScalar(value*.85)
      for(const [i,lamp] of lamps.entries()){
        lamp.position.set(4*Math.sin(turn*t),1.1,4*(1-2*i))
      }
    }
  }
}

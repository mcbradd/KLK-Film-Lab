import * as T from '../vendor/three.js'
import {axisX,radius,count,width,solve,height,clearance,end,peak,fps} from './solve.mjs'
const $=id=>document.getElementById(id),stage=$('stage'),canvas=stage.querySelector('canvas')
const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true})
function fail(){
  stage.hidden=$('tools').hidden=$('toggle').hidden=true
  $('failure').hidden=false
}
if(!ctx) fail()
else setup()

function metal(color,specular=0xffc085,shininess=58){
  return new T.MeshPhongMaterial({color,specular,shininess,side:T.DoubleSide})
}
function sleeve(){
  const group=new T.Group()
  // Turn a lined, embroidered tube around its local Y axis, then point it down Z.
  group.rotation.x=Math.PI/2
  function ring(r,z,h,m,open=true){
    const part=new T.Mesh(new T.CylinderGeometry(r,r,h,96,r===radius?48:1,open),m)
    part.position.y=z;group.add(part);return part
  }
  const c=document.createElement('canvas')
  c.width=1536;c.height=1024
  const g=c.getContext('2d')
  const stripe=(y,h,color)=>{g.fillStyle=color;g.fillRect(0,y,c.width,h)}
  stripe(0,1024,'#126279')
  for(let y=0;y<1024;y+=64)for(let x=0;x<c.width;x+=64){
    g.strokeStyle='#247187';g.lineWidth=2
    g.beginPath();g.moveTo(x,y);g.lineTo(x+32,y+32);g.lineTo(x+64,y);g.stroke()
    g.beginPath();g.moveTo(x,y+32);g.lineTo(x+32,y+64);g.lineTo(x+64,y+32);g.stroke()
  }
  for(let flip=0;flip<2;flip++){
    g.save()
    if(flip){g.translate(0,1024);g.scale(1,-1)}
    stripe(0,154,'#102944')
    for(const [y,h] of [[12,3],[37,3],[120,4],[146,8],[171,3]])stripe(y,h,'#fcbb6c')
    for(let x=0;x<c.width;x+=96){
      g.save();g.translate(x+48,80);g.rotate(Math.PI/4)
      g.fillStyle='#de9952';g.fillRect(-20,-20,40,40)
      g.fillStyle='#102944';g.fillRect(-14,-14,28,28)
      g.fillStyle='#ffdb93';g.fillRect(-6,-6,12,12)
      g.restore()
    }
    g.restore()
  }
  for(let i=0;i<1024;i+=3)stripe(i,1,'rgba(6,17,36,.17)')
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mat=new T.MeshPhongMaterial({map,specular:0x2e565d,shininess:21})
  const cloth=ring(radius,0,264,mat).geometry
  const pos=cloth.attributes.position
  const color=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  cloth.setAttribute('color',color)
  mat.vertexColors=true
  // Soft local shading based on the nearest hair node in sleeve coordinates.
  group.shade=(p,y)=>{
    const sizes=p.map((_,j)=>width(j))
    for(let i=0;i<pos.count;i++){
      const x=axisX+pos.getX(i),v=y-pos.getZ(i),z=pos.getY(i)
      let occlusion=0
      if(Math.abs(z)<75)for(let j=0;j<p.length;j++){
        const q=p[j],r=sizes[j]+33
        const d2=(x-q[0])**2+(v-q[1])**2+(z-q[2])**2
        if(d2<r*r)occlusion=Math.max(occlusion,1-d2/(r*r))
      }
      const light=1-.84*occlusion*occlusion
      color.setXYZ(i,light,light,light)
    }
    color.needsUpdate=true
  }
  const lining=metal(0x102138,0x19223b)
  ring(70,0,264,lining)

  for(const s of [-1,1]){
    const lip=new T.Mesh(new T.TorusGeometry(73,3,12,96),metal(0xd89356))
    lip.rotation.x=Math.PI/2;lip.position.y=s*132;group.add(lip)
    const inner=new T.Mesh(new T.TorusGeometry(69,2,10,96),metal(0x21475d,0x446577))
    inner.rotation.x=Math.PI/2;inner.position.y=s*123;group.add(inner)
  }
  return group
}

function lock(){
  const sides=12,layers=9,geo=new T.BufferGeometry(),index=[],colors=[]
  const pos=new T.BufferAttribute(new Float32Array(layers*(count+1)*sides*3),3)
  const tint=[0xc32d12,0xff771b,0xcb240d,0xffc562,0xe53712,0xb31a10,0xff8c2e,0xe44516,0xffb34b]
  for(let l=0;l<layers;l++)for(let i=0;i<=count;i++)for(let a=0;a<sides;a++){
    const c=new T.Color(tint[l]).multiplyScalar(.68+.46*i/count+.16*Math.cos(a*2.56))
    const n=colors.length/3,j=a===sides-1?n-sides+1:n+1
    colors.push(c.r,c.g,c.b)
    if(i<count)index.push(n,j,n+sides,j,j+sides,n+sides)
  }
  geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(index)
  const mesh=new T.Mesh(geo,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,specular:0xe17d46,shininess:38}))
  mesh.frustumCulled=false
  const V=T.Vector3,n=new V(),b=new V(),t=new V(),a=new V()
  function update(p){
    let id=0
    for(let l=0;l<layers;l++)for(let i=0;i<=count;i++){
      const [x,y,z]=p[i],w=width(i),twist=(l-1)*Math.PI/4+2*i/count+.52*Math.sin(i*.33+l*1.7)
      t.fromArray(p[Math.min(i+1,count)]).sub(a.fromArray(p[Math.max(i-1,0)])).normalize()
      n.set(-t.y,t.x,0).normalize();b.crossVectors(t,n)
      const spread=.34*Math.sin(i/count*Math.PI)**2
      const taper=1-.44*i/count
      for(let j=0;j<sides;j++){
        const theta=j*Math.PI*2/sides
        // The outer fibers stay inside width(i), including their circular sections.
        const h=w*(l?(.72+spread*.35)*Math.cos(twist)+(.28-spread*.35)*Math.cos(theta):.83*taper*Math.cos(theta))
        const v=w*(l?(.56+spread*.44)*Math.sin(twist)+(.24-spread*.3)*Math.sin(theta):.62*taper*Math.sin(theta))
        pos.setXYZ(id++,x+h*n.x+v*b.x,y+h*n.y+v*b.y,z+h*n.z+v*b.z)
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
  }
  return {mesh,update}
}

function trace(){
  const line=new T.InstancedMesh(new T.CylinderGeometry(1.65,1.65,1,8),
    new T.MeshBasicMaterial({color:0xffeed0,depthTest:false,transparent:true}),128)
  const stamp=new T.Object3D(),up=new T.Vector3(0,1,0)
  line.renderOrder=5;line.frustumCulled=false
  function update(p,y){
    // Clip the centerline to the actual circle, not the wider contact envelope.
    let travel=0;line.count=0
    for(let i=0;i<count;i++){
      const a=new T.Vector3(...p[i]),d=new T.Vector3(...p[i+1]).sub(a)
      const x=a.x-axisX,v=a.y-y,A=d.x*d.x+d.y*d.y,B=x*d.x+v*d.y,C=x*x+v*v-radius*radius
      const disc=B*B-A*C
      if(disc<=0)continue
      const lo=Math.max(0,(-B-Math.sqrt(disc))/A),hi=Math.min(1,(-B+Math.sqrt(disc))/A)
      if(lo>=hi)continue
      const len=d.length(),span=(hi-lo)*len
      stamp.quaternion.setFromUnitVectors(up,d.clone().normalize())
      for(let s=-travel%16;s<span;s+=16){
        const start=Math.max(s,0),stop=Math.min(s+9,span)
        if(stop<=start)continue
        stamp.scale.y=stop-start
        stamp.position.copy(a).addScaledVector(d,lo+(start+stop)/(2*len))
        stamp.updateMatrix();line.setMatrixAt(line.count++,stamp.matrix)
      }
      travel+=span
    }
    line.visible=line.count>0&&$('xray').checked
    line.instanceMatrix.needsUpdate=true
  }
  return {line,update}
}


function setup(){
  const r=new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
  r.setPixelRatio(Math.min(devicePixelRatio,2));r.autoClear=false
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,3500),scene=new T.Scene()
  scene.add(new T.HemisphereLight(0xfff7f1,0x9085af,1.45))
  for(const [x,y,z,c,p] of [[-3,4,3,0xffedda,2.25],[3,1,-2,0xabcaff,2.7],[1,-1,-4,0xff9673,1.35]]){
    const light=new T.DirectionalLight(c,p);light.position.set(x,y,z);scene.add(light)
  }
  const fabric=sleeve(),strand=lock(),xray=trace()
  scene.add(fabric,strand.mesh,xray.line)
  const black=metal(0x13253c,0x405878),gold=metal(0xc37b3e)
  const clasp=new T.Group();scene.add(clasp)
  clasp.position.set(-102,232,0);clasp.rotation.z=.77
  for(const [y,h,w,mat] of [[5,30,22,black],[-8,6,23,gold],[15,4,23,gold],[21,8,16,black],[25,4,16,gold],[2,2,22.5,gold]]){
    const m=new T.Mesh(new T.CylinderGeometry(w,w,h,48),mat)
    m.position.y=y;clasp.add(m)
  }
  const panes=Array.from(document.querySelectorAll('.viewport')),old=solve(0)
  const cache=new Map([[0,old]])
  let yaw=0,frame=peak,playing=false,anchor=0,travel=275,handle
  function render(){
    const box=canvas.getBoundingClientRect()
    if(box.width<1)return
    const angle=(yaw+21)*Math.PI/180,y=height(frame,travel)
    fabric.position.set(axisX,y,0)
    const bottom=Math.min(-165,y-112),center=(bottom+295)/2
    camera.position.set(axisX+1000*Math.sin(angle),center+250,1000*Math.cos(angle))
    camera.lookAt(axisX,center,0);camera.updateMatrixWorld()
    r.setScissorTest(false);r.clear();r.setScissorTest(true)
    panes.forEach((pane,i)=>{
      const b=pane.getBoundingClientRect()
      const dims=[b.left-box.left,box.bottom-b.bottom,b.width,b.height].map(Math.round)
      r.setViewport(...dims);r.setScissor(...dims)
      const span=Math.max(295-bottom,375*b.height/b.width)
      camera.top=span/2;camera.bottom=-span/2
      camera.left=-span*.5*b.width/b.height;camera.right=-camera.left;camera.updateProjectionMatrix()
      const p=(i?cache.get(travel):old)[frame]
      strand.update(p);fabric.shade(p,y)
      if(!i)xray.update(p,y)
      else xray.line.visible=false
      const gap=clearance(p,y),label=$(i?'fresh':'old')
      label.textContent=gap<0?'Overlap':gap<3?'Skimming':'Clear'
      label.dataset.contact=String(gap<0)
      r.render(scene,camera)
    })
    stage.dataset.yaw=String(yaw);stage.dataset.frame=String(frame);stage.dataset.travel=String(travel)
    $('count').textContent=frame+' / '+end;$('frame').value=frame
    $('status').textContent=!travel?'Sleeve down':!frame||frame===end?'Sleeve down':frame<peak?'Rising':frame<=end-peak?'At peak lift':'Lowering'
  }
  function resize(){r.setSize(canvas.clientWidth,canvas.clientHeight,false);render()}
  function pause(){cancelAnimationFrame(handle);playing=false;$('play').textContent=frame===end?'Replay':'Play'}
  function tick(t){
    if(!playing)return
    const f=Math.min(end,Math.max(0,Math.floor((t-anchor)*fps/1000)))
    if(f!==frame){frame=f;render()}
    if(frame===end)pause()
    else handle=requestAnimationFrame(tick)
  }
  function start(){
    if(playing)return pause()
    if(frame>=end)frame=0
    anchor=performance.now()-frame*1000/fps
    playing=true;$('play').textContent='Hold';render();handle=requestAnimationFrame(tick)
  }
  function choose(){
    pause()
    travel=Number($('travel').value)
    $('value').textContent=travel+' mm'
    $('travel').setAttribute('aria-valuetext',travel+' millimeters')
    if(!cache.has(travel))cache.set(travel,solve(travel))
    render()
  }
  $('play').onclick=start
  $('hold').onclick=()=>{frame=peak;pause();render()}
  $('frame').oninput=e=>{frame=Number(e.target.value);pause();render()}
  $('reset').onclick=()=>{yaw=0;render()}
  $('travel').oninput=choose
  $('xray').onchange=render
  stage.onkeydown=e=>{
    if(e.key==='ArrowRight')yaw+=10
    else if(e.key==='ArrowLeft')yaw-=10
    else if(e.key==='Home')yaw=0
    else if(e.key===' ')start()
    else return
    e.preventDefault();render()
  }
  let drag=null
  stage.onpointerdown=e=>{if(!e.isPrimary)return;stage.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,id:e.pointerId}}
  // Take only the horizontal gesture so a fling cannot consume the next Play tap.
  stage.addEventListener('touchmove',e=>{
    if(!drag||!e.cancelable||e.touches.length!==1)return
    const finger=e.touches[0]
    const dx=Math.abs(finger.clientX-drag.x),dy=Math.abs(finger.clientY-drag.y)
    if(Math.max(dx,dy)<4)return
    drag.horizontal??=dx>dy
    if(drag.horizontal)e.preventDefault()
  },{passive:false})
  stage.onpointermove=e=>{
    if(drag?.id===e.pointerId){yaw=drag.yaw+(e.clientX-drag.x)*360/stage.clientWidth;render()}
  }
  stage.onlostpointercapture=()=>{drag=null}
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();fail()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  choose();resize();new ResizeObserver(resize).observe(stage)
}

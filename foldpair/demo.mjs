import {clearance} from './clearance.mjs'
import * as T from '../vendor/three.js'
import {dx,half,depth,count,width,solve,height,gap,profile,pieces,end,peak,fps} from './solve.mjs'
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

function swatch(){
  const c=document.createElement('canvas')
  c.width=1536;c.height=896
  const g=c.getContext('2d')
  g.fillStyle='#343a91';g.fillRect(0,0,c.width,c.height)
  // Staggered fans follow the weave as the ridge moves through the swatch.
  g.lineWidth=3
  for(let j=0;j<19;j++)for(let i=0;i<=12;i++){
    const x=(i+j%2*.5)*128,y=j*52
    g.fillStyle='#343a91';g.strokeStyle='#565bb6'
    for(let r=64;r>=16;r-=16){
      g.beginPath();g.arc(x,y,r,Math.PI,2*Math.PI);g.fill();g.stroke()
    }
    g.fillStyle='#9096e4';g.beginPath();g.arc(x,y-8,4,0,Math.PI*2);g.fill()
  }
  for(let i=0;i<2;i++){
    g.save()
    if(i){g.translate(0,896);g.scale(1,-1)}
    g.fillStyle='#1d1a50';g.fillRect(0,0,1536,92)
    for(const [y,h] of [[4,8],[25,2],[71,2],[84,6],[106,3]]){
      g.fillStyle='#efbc68';g.fillRect(0,y,1536,h)
    }
    for(let x=32;x<c.width;x+=64){
      g.save();g.translate(x,48);g.rotate(Math.PI/4)
      g.fillStyle='#ffbb68';g.fillRect(-11,-11,22,22)
      g.fillStyle='#42286a';g.fillRect(-6,-6,12,12)
      g.restore()
    }
    g.restore()
  }
  for(let i=0;i<c.height;i+=3){g.fillStyle='rgba(16,12,42,.16)';g.fillRect(0,i,c.width,1)}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const geo=new T.PlaneGeometry(2*half,2*depth,2*half/dx,56)
  geo.rotateX(-Math.PI/2)
  const mesh=new T.Mesh(geo,new T.MeshPhongMaterial({map,side:T.DoubleSide,vertexColors:true,specular:0x37304d,shininess:24}))
  mesh.frustumCulled=false
  const pos=geo.attributes.position,color=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  geo.setAttribute('color',color)
  function update(row,locks){
    const nodes=locks.flat()
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=row[i%row.length],z=pos.getZ(i)
      pos.setY(i,y)
      let d=1
      for(const q of nodes){
        if(Math.abs(q[0]-x)>42)continue
        d=Math.min(d,((q[0]-x)**2+(q[1]-y)**2+(q[2]-z)**2)/1764)
      }
      const light=1-.83*(1-d)**2
      color.setXYZ(i,light,light,light)
    }
    pos.needsUpdate=color.needsUpdate=true;geo.computeVertexNormals()
  }
  return {mesh,update}
}
function lock(id){
  const sides=12,layers=9,geo=new T.BufferGeometry(),index=[],colors=[]
  const pos=new T.BufferAttribute(new Float32Array(layers*(count+1)*sides*3),3)
  const tint=id?[0xbe260b,0xff7821,0xf04f15,0xffb53e,0xff620b,0xb42314,0xef5311,0xfc672a,0xffa13a]:[0xc32d12,0xff771b,0xcb240d,0xffc562,0xe53712,0xb31a10,0xff8c2e,0xe44516,0xffb34b]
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
    new T.MeshBasicMaterial({color:0xffeed0,depthTest:false,transparent:true}),512)
  const stamp=new T.Object3D(),up=new T.Vector3(0,1,0)
  line.renderOrder=5;line.frustumCulled=false

  function update(locks,row){
    line.count=0
    for(const p of locks){
      let distance=0
      pieces(p,row,(a,b)=>{
        const h=a[1]-height(row,a[0]),k=b[1]-height(row,b[0])
        if(h>=0&&k>=0)return
        const lo=h<0?0:h/(h-k),hi=k<0?1:h/(h-k)
        const start=new T.Vector3(...a),d=new T.Vector3(...b).sub(start)
        const length=d.length(),span=(hi-lo)*length
        stamp.quaternion.setFromUnitVectors(up,d.clone().normalize())
        for(let s=-(distance%13);s<span;s+=13){
          const x=Math.max(0,s),y=Math.min(span,s+8)
          if(y<=x)continue
          stamp.scale.y=y-x
          stamp.position.copy(start).addScaledVector(d,lo+(x+y)/(2*length))
          stamp.updateMatrix();line.setMatrixAt(line.count++,stamp.matrix)
        }
        distance+=span
      })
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

  const fabric=swatch(),strands=[lock(0),lock(1)],xray=trace(),old=solve(0)
  scene.add(fabric.mesh,...strands.map(s=>s.mesh),xray.line)
  const black=metal(0x10213b,0x334563),gold=metal(0xca8d37)
  for(const p of old[0]){
    const clasp=new T.Group();scene.add(clasp)
    clasp.position.fromArray(p[0]);clasp.rotation.z=.78
    for(const [y,h,w,mat] of [[6,26,14,black],[-6,5,15,gold],[16,5,15,gold],[20,5,11,black],[23,3,11,gold],[4,2,14.5,gold]]){
      const m=new T.Mesh(new T.CylinderGeometry(w,w,h,48),mat)
      m.position.y=y;clasp.add(m)
    }
  }
  const panes=Array.from(document.querySelectorAll('.viewport'))
  const cache=new Map([[0,old]])
  let yaw=0,frame=peak,playing=false,anchor=0,lift=110,handle
  function render(){
    const box=canvas.getBoundingClientRect()
    if(box.width<1)return

    const angle=(yaw-24)*Math.PI/180,row=profile(frame,lift)
    camera.position.set(1000*Math.sin(angle),510,1000*Math.cos(angle))
    camera.lookAt(0,48,0);camera.updateMatrixWorld()
    r.setScissorTest(false);r.clear();r.setScissorTest(true)
    panes.forEach((pane,i)=>{
      const b=pane.getBoundingClientRect()
      const dims=[b.left-box.left,box.bottom-b.bottom,b.width,b.height].map(Math.round)
      r.setViewport(...dims);r.setScissor(...dims)
      const span=Math.max(324,473*b.height/b.width)
      camera.top=span/2;camera.bottom=-span/2
      camera.left=-span*.5*b.width/b.height;camera.right=-camera.left;camera.updateProjectionMatrix()
      const p=(i?cache.get(lift):old)[frame]

      strands.forEach((s,j)=>s.update(p[j]));fabric.update(row,p)
      if(!i)xray.update(p,row)
      else xray.line.visible=false
      const inside=p.some(lock=>gap(lock,row)<0),label=$(i?'fresh':'old')
      const risk=!inside&&p.some(lock=>clearance(lock,row)<=0)
      label.textContent=inside?'Below cloth':risk?'Edge risk':'Clear'
      label.dataset.contact=String(inside||risk)
      r.render(scene,camera)
    })
    stage.dataset.yaw=String(yaw);stage.dataset.frame=String(frame);stage.dataset.lift=String(lift)
    $('count').textContent=frame+' / '+end;$('frame').value=frame
    $('status').textContent=!lift||!frame||frame===end?'No fold':frame<peak?'Fold rising':frame===peak?'Peak fold':'Fold easing'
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
    lift=Number($('lift').value)
    $('value').textContent=lift+' mm'
    $('lift').setAttribute('aria-valuetext',lift+' millimeters')
    if(!cache.has(lift))cache.set(lift,solve(lift))
    render()
  }
  $('play').onclick=start
  $('hold').onclick=()=>{frame=peak;pause();render()}
  $('frame').oninput=e=>{frame=Number(e.target.value);pause();render()}
  $('reset').onclick=()=>{yaw=0;render()}
  $('lift').oninput=choose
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

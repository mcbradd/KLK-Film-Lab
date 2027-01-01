import * as T from '../vendor/three.js'
import {solve,offset} from './solve.mjs'
const $=id=>document.getElementById(id),stage=$('stage'),canvas=stage.querySelector('canvas')
const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true})
function fail(){
  stage.hidden=true
  $('tools').hidden=$('types').hidden=true
  $('failure').hidden=false
}
if(!ctx) fail()
else setup()

function silk(){
  const c=document.createElement('canvas')
  c.width=c.height=1024
  const g=c.getContext('2d')
  g.fillStyle='#bc1e3e';g.fillRect(0,0,1024,1024)
  const stripe=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  for(const x of [0,1]){
    g.save();if(x){g.translate(1024,0);g.scale(-1,1)}
    stripe(0,0,20,1024,'#641634');stripe(18,0,5,1024,'#ef9757')
    stripe(39,0,2,1024,'#ffc975');g.restore()
  }
  stripe(0,978,1024,42,'#761637')
  for(const [y,h] of [[902,3],[919,7],[967,7],[978,3],[1014,4]])stripe(0,y,1024,h,'#f9bd76')
  for(let i=0;i<24;i++){
    g.save();g.translate(52+i*40,947);g.rotate(Math.PI/4)
    stripe(-8,-8,16,16,'#fbba65');stripe(-4,-4,8,8,'#791731')
    g.restore()
  }
  for(let i=0;i<1024;i+=3){
    stripe(i,0,1,1024,'rgba(255,197,122,.08)')
    stripe(0,i,1024,1,'rgba(35,0,6,.12)')
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshPhongMaterial({map,side:T.DoubleSide,specular:0x914249,shininess:26})
}
const V=T.Vector3
function clothSurface(g,material){
  const {cols:w,rows:h}=g
  const geo=new T.PlaneGeometry(1,1,w-1,h-1)
  const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false
  return {mesh,update(p){
    geo.attributes.position.array.set(p);geo.attributes.position.needsUpdate=true;geo.computeVertexNormals()
  }}
}
function hairSurface(g){
  const {cols,rows}=g,sides=9,layers=5
  const geo=new T.BufferGeometry(),index=[],pos=new T.BufferAttribute(new Float32Array(cols*rows*sides*layers*3),3)
  const col=[],color=new T.Color()
  for(let c=0;c<cols;c++)for(let layer=0;layer<layers;layer++)for(let r=0;r<rows;r++)for(let a=0;a<sides;a++){
    const i=col.length/3
    color.set([3,4,11].includes(c)?0xc51d38:[0x301b26,0x512333,0x402135,0x281b2c][c%4])
    color.multiplyScalar((.58+.58*r/rows)*(.86+.32*Math.sin(8*c+3*layer+4*a)))
    col.push(color.r,color.g,color.b)
    const j=a===sides-1?i-sides+1:i+1
    if(r<rows-1)index.push(i,j,i+sides,j,j+sides,i+sides)
  }
  geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(index)
  const mesh=new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:65,specular:0x846279}))
  mesh.frustumCulled=false
  const v=new V(),b=new V(),n=new V(),other=new V(),tangent=new V()
  function update(p){
    const point=(c,r,out)=>out.fromArray(p,(Math.min(rows-1,Math.max(0,r))*cols+c)*3)
    let id=0
    for(let c=0;c<cols;c++)for(let layer=0;layer<layers;layer++){
      n.set(1,0,0)
      for(let r=0;r<rows;r++){
        point(c,r,v)
        tangent.copy(point(c,r+1,other)).sub(point(c,r-1,other)).normalize()
        n.addScaledVector(tangent,-n.dot(tangent)).normalize()
        b.crossVectors(tangent,n)
        const u=r/(rows-1),width=Math.pow(Math.max(.0005,1-u**2.6),.65)
        const twist=c*.54+u*1.47+layer*2.4
        if(layer)v.addScaledVector(n,.024*Math.cos(twist)*width).addScaledVector(b,.010*Math.sin(twist)*width)
        for(let a=0;a<sides;a++){
          const theta=a*Math.PI*2/sides
          const x=Math.cos(theta)*(layer?.0045:.026)*width,y=Math.sin(theta)*(layer?.0045:.013)*width
          pos.setXYZ(id++,v.x+x*n.x+y*b.x,v.y+x*n.y+y*b.y,v.z+x*n.z+y*b.z)
        }
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
  }
  return {mesh,update}
}
function setup(){
  const r=new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
  r.setPixelRatio(Math.min(devicePixelRatio,2));r.autoClear=false
  const camera=new T.OrthographicCamera(-1,1,1,-1,.05,15),scene=new T.Scene()
  scene.add(new T.HemisphereLight(0xfff7f1,0x9085af,1.45))
  for(const [x,y,z,c,p] of [[-3,4,3,0xffedda,2.25],[3,1,-2,0xabcaff,2.7],[1,-1,-4,0xff9673,1.35]]){
    const light=new T.DirectionalLight(c,p);light.position.set(x,y,z);scene.add(light)
  }
  const material=silk()
  function metal(c,s=0xac9566){return new T.MeshPhongMaterial({color:c,specular:s,shininess:49})}
  const gold=metal(0xda9351),black=metal(0x27374d,0x627088),steel=metal(0x738397,0xaac6ea)
  function rod(parent,x,y,z,width,radius,mat){
    const m=new T.Mesh(new T.CylinderGeometry(radius,radius,width,32),mat)
    m.rotation.z=Math.PI*.5;m.position.set(x,y,z);parent.add(m);return m
  }
  const rig=new T.Group();scene.add(rig)
  rod(scene,0,.61,0,1.57,.012,steel)
  for(const side of [-1,1]){
    rod(scene,side*.78,.61,0,.026,.032,gold)
    rod(scene,side*.747,.61,0,.029,.023,black)
    rod(rig,side*.32,.61,0,.092,.037,gold)
    rod(rig,side*.32,.61,0,.052,.039,black)
    const brace=new T.Mesh(new T.BoxGeometry(.035,.094,.027),gold)
    brace.position.set(side*.32,.558,0);rig.add(brace)
  }
  rod(rig,0,.5,0,.762,.042,black)
  for(const x of [-.375,-.344,-.164,0,.164,.344,.375])rod(rig,x,.5,0,.015,.044,gold)
  const panes=Array.from(document.querySelectorAll('.viewport'))
  let yaw=0,kind='cloth',frame=12,playing=false,anchor=0,demo,surface,handle
  function render(){
    const box=canvas.getBoundingClientRect()
    if(box.width<1)return
    const angle=(yaw+12)*Math.PI/180
    camera.position.set(.08+4*Math.sin(angle),.91,4*Math.cos(angle))
    camera.lookAt(.08,.095,0);camera.updateMatrixWorld()
    r.setScissorTest(false);r.clear();r.setScissorTest(true)
    const x=offset(frame);rig.position.x=x
    panes.forEach((pane,i)=>{
      const b=pane.getBoundingClientRect()
      const dims=[b.left-box.left,box.bottom-b.bottom,b.width,b.height].map(Math.round)
      r.setViewport(...dims);r.setScissor(...dims)
      const span=Math.max(1.28,2.04*b.height/b.width)
      camera.top=span/2;camera.bottom=-span/2
      camera.left=-span*.5*b.width/b.height;camera.right=-camera.left;camera.updateProjectionMatrix()
      surface.update(demo.frames[i?frame:0])
      surface.mesh.position.x=i?0:x-offset(0)
      r.render(scene,camera)
    })
    stage.dataset.yaw=String(yaw);stage.dataset.frame=String(frame);stage.dataset.kind=kind
    $('count').textContent=frame+' / 72';$('frame').value=frame
    $('status').textContent=frame<12?'Clamps moving':frame===12?'Clamps stop':'Clamps at rest'
  }
  function resize(){r.setSize(canvas.clientWidth,canvas.clientHeight,false);render()}
  function pause(){cancelAnimationFrame(handle);playing=false;$('play').textContent=frame===72?'Replay':'Play'}
  function tick(t){
    if(!playing)return
    const f=Math.min(72,Math.max(0,Math.floor((t-anchor)*24/1000)))
    if(f!==frame){frame=f;render()}
    if(frame===72)pause()
    else handle=requestAnimationFrame(tick)
  }
  function start(){
    if(playing)return pause()
    if(frame>=72)frame=0
    anchor=performance.now()-frame*1000/24
    playing=true;$('play').textContent='Pause';render();handle=requestAnimationFrame(tick)
  }
  function choose(k){
    pause()
    const replace=kind!==k||!surface
    kind=k
    const damping=Number($('damp').value)
    $('value').textContent=damping+' /s'
    for(const name of ['hair','cloth'])$(name).setAttribute('aria-pressed',String(k===name))
    demo=solve(k,damping)
    if(replace){
      if(surface){scene.remove(surface.mesh);surface.mesh.geometry.dispose();if(surface.mesh.material!==material)surface.mesh.material.dispose()}
      surface=k==='cloth'?clothSurface(demo,material):hairSurface(demo)
      scene.add(surface.mesh)
    }
    render()
  }
  $('play').onclick=start
  $('hold').onclick=()=>{frame=12;pause();render()}
  $('frame').oninput=e=>{frame=Number(e.target.value);pause();render()}
  $('reset').onclick=()=>{yaw=0;render()}
  $('damp').oninput=()=>choose(kind)
  $('cloth').onclick=()=>choose('cloth');$('hair').onclick=()=>choose('hair')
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
  choose(kind);resize();new ResizeObserver(resize).observe(stage)
}

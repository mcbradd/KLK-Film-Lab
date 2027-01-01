import * as T from '../vendor/three.js'
import {simulate,n,last,fps} from './solve.mjs'

const $=id=>document.getElementById(id),stage=$('stage'),canvas=stage.querySelector('canvas')
const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true})
function fail(){
  stage.hidden=$('tools').hidden=true
  $('failure').hidden=false
}

// A woven edge and a directional lobe fixed to the local yarn direction.
// Both the normal and width axis follow the deformed section.
function satin(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      attribute vec3 widthAxis;
      varying vec3 N,B;
      varying vec2 st;
      void main(){
        st=uv;
        N=normalMatrix*normal;
        B=normalMatrix*widthAxis;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 N,B;
      varying vec2 st;
      float gloss(vec3 n,vec3 b,vec3 l) {
        vec3 h=normalize(l+vec3(0.,0.,1.));
        float a=dot(h,normalize(cross(b,n)));
        float c=dot(h,b);
        return exp(-63.*a*a-11.*c*c)*smoothstep(.1,.6,dot(n,h));
      }
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 b=normalize(B-n*dot(n,B));
        vec3 l=normalize(vec3(-.5,.75,.73));
        float y=abs(st.y*2.-1.);
        float aa=max(.001,fwidth(y)*.52);
        float gold=1.-smoothstep(.016-aa,.016+aa,abs(y-.876));
        gold=max(gold,smoothstep(.968-aa,.968+aa,y));
        float weave=sin(st.y*310.)*(1.-smoothstep(.006,.024,fwidth(st.y)));
        float hem=smoothstep(.9,.96,y);
        vec3 dye=mix(vec3(.72,.015,.069),vec3(.24,.001,.034),hem);
        dye=mix(dye,vec3(1.,.5,.135),gold);
        vec3 col=dye*(.18+.94*max(0.,dot(n,l))+.045*weave);
        col+=vec3(1.,.49,.36)*gloss(n,b,l)*.99;
        col+=vec3(.82,.43,.66)*gloss(n,b,normalize(vec3(.61,-.79,.19)))*.72;
        col+=vec3(.63,.29,.19)*gloss(n,b,normalize(vec3(-.47,-.76,.37)));
        col+=vec3(1.,.24,.12)*pow(1.-abs(n.z),3.)*.49;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
}
function guide(u){
  const a=2*Math.PI*u
  const dir=Math.atan2(3.65*Math.cos(a),6)
  return {x:6*u-3,y:.58*Math.sin(a),dir,base:.76*Math.sin(a+.2)+.34*Math.sin(2*a-.78)+.72*Math.sin(a*.5)**4}
}
function ribbon(){
  const geo=new T.BufferGeometry(),m=24,columns=m+1
  const attr=()=>new T.BufferAttribute(new Float32Array((n+1)*columns*3),3)
  const pos=attr(),axis=attr(),indices=[],uv=[]
  const shape=Array.from({length:n+1},(_,i)=>guide(i/n))
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    uv.push(i/n,j/m)
    const a=i*columns+j,b=a+columns
    if(i<n&&j<m)indices.push(a,b,a+1,b,b+1,a+1)
  }
  geo.setIndex(indices);geo.setAttribute('position',pos);geo.setAttribute('widthAxis',axis)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  function pose(row,scale){
    shape.forEach(({x,y,dir,base},i)=>{
      const angle=base+row[i]*scale,c=Math.cos(angle),s=Math.sin(angle)
      const bx=-Math.sin(dir),by=Math.cos(dir)
      for(let j=0;j<=m;j++){
        const k=i*columns+j,t=2*j/m-1
        const w=.59*t,camber=.104*(1-t*t)+.012*Math.cos(2*Math.PI*t+i*.072)
        const across=c*w-s*camber
        pos.setXYZ(k,x+bx*across,y+by*across,s*w+c*camber)
        axis.setXYZ(k,bx*c,by*c,s)
      }
    })
    pos.needsUpdate=axis.needsUpdate=true
    geo.computeVertexNormals()
  }
  return {mesh:new T.Mesh(geo,satin()),pose}
}
function setup(){
  const renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.autoClear=false
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,40)
  const frames=simulate(),strips=[ribbon(),ribbon()]
  scene.add(new T.HemisphereLight(0xfff7ef,0x7c6482,1.5),...strips.map(o=>o.mesh))
  const sun=new T.DirectionalLight(0xfff0d3,2.7)
  sun.position.set(-4,6,5);scene.add(sun)
  for(const i of [0,1]){
    const {x,y,dir,base}=guide(i),pin=new T.Group()
    pin.position.set(x,y,0);pin.rotation.order='ZXY';pin.rotation.set(base,0,dir)
    const brass=new T.MeshPhongMaterial({color:0xc78e47,specular:0xffe1a2,shininess:26})
    const black=new T.MeshPhongMaterial({color:0x1f2431,specular:0x756676})
    function band(y,height,radius,mat){
      const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,height,40),mat)
      mesh.position.y=y;pin.add(mesh)
    }
    band(0,1.4,.137,brass)
    for(const side of [-1,1]){
      band(.669*side,.104,.167,black);band(.736*side,.038,.15,brass)
      band(.78*side,.05,.092,brass)
    }
    scene.add(pin)
  }
  const panes=Array.from(document.querySelectorAll('.viewport'))
  let frame=21,yaw=0,playing=false,handle,anchor
  function render(){
    const box=canvas.getBoundingClientRect()
    if(box.width<1)return
    const gust=Number($('gust').value)
    const a=(yaw-12)*Math.PI/180
    camera.position.set(10*Math.sin(a),1.8,10*Math.cos(a))
    camera.lookAt(0,0,0);camera.updateMatrixWorld()
    renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true)
    panes.forEach((pane,i)=>{
      const b=pane.getBoundingClientRect()
      const dims=[b.left-box.left,box.bottom-b.bottom,b.width,b.height].map(Math.round)
      renderer.setViewport(...dims);renderer.setScissor(...dims)
      const span=Math.max(3.1,7.72*b.height/b.width)
      camera.top=span/2;camera.bottom=-span/2
      camera.left=-span*.5*b.width/b.height;camera.right=-camera.left
      camera.updateProjectionMatrix()
      strips[i].pose(frames[frame][i],gust/100)
      strips[i].mesh.visible=true;strips[1-i].mesh.visible=false
      renderer.render(scene,camera)
    })
    stage.dataset.yaw=yaw;stage.dataset.frame=frame;stage.dataset.gust=gust
    $('count').textContent=frame+' / '+last;$('frame').value=frame
    $('value').textContent=gust+'%'
    $('gust').setAttribute('aria-valuetext',gust+' percent')
    $('status').textContent=!gust?'Still air':frame===0?'Ready':frame<20?'Gust blowing':'Gust over'
  }
  function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);render()}
  function pause(){cancelAnimationFrame(handle);playing=false;$('play').textContent=frame===last?'Replay':'Play'}
  function tick(t){
    if(!playing)return
    // The first callback timestamp can predate the Play tap.
    const f=Math.min(last,Math.max(frame,Math.floor((t-anchor)*fps/1000)))
    if(f!==frame){frame=f;render()}
    if(frame===last)pause()
    else handle=requestAnimationFrame(tick)
  }
  function start(){
    if(playing)return pause()
    if(frame===last)frame=0
    anchor=performance.now()-frame*1000/fps
    playing=true;$('play').textContent='Hold';render();handle=requestAnimationFrame(tick)
  }
  function seek(f){frame=Math.min(last,Math.max(0,f));pause();render()}
  $('play').onclick=start
  $('restart').onclick=()=>{seek(0);start()}
  $('gustEnd').onclick=()=>seek(21)
  $('next').onclick=()=>seek(frame+1)
  $('prev').onclick=()=>seek(frame-1)
  $('frame').onpointerdown=pause
  $('frame').onkeydown=e=>{
    if(['Home','End','ArrowRight','ArrowLeft','ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.key))pause()
  }
  $('frame').oninput=e=>seek(Number(e.target.value))
  $('reset').onclick=()=>{yaw=0;render()}
  $('gust').oninput=render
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
  stage.hidden=$('tools').hidden=false
  $('failure').hidden=true
  resize();new ResizeObserver(resize).observe(stage)
}
if(ctx)try{setup()}catch(error){fail();console.error(error)}

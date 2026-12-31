import * as T from '../vendor/three.js'
const $=s=>document.querySelector(s)
const canvas=$('canvas'), time=$('#time')
try{setup()}catch(e){$('#error').hidden=false;console.error(e)}

function setup(){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,stencil:true})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.05,40)
 const beacon=new T.Group(),pulse=new T.Group(),base=new T.Group()
 scene.add(beacon,pulse,base)
 scene.add(new T.HemisphereLight(0xd2ebff,0x406280,1.4))
 for(const [c,i,x,y,z] of [[0xffe3c1,3,3,4,2],[0x4cfaff,4,-2,1,-2],[0xff7040,3,0,-1,-3]]){
  const l=new T.DirectionalLight(c,i)
  l.position.set(x,y,z);scene.add(l)
 }
 function solid(parent,g,m,y=0){
  const obj=new T.Mesh(g,m);obj.position.y=y;parent.add(obj);return obj
 }
 const brass=new T.MeshStandardMaterial({color:0xe69959,metalness:.38,roughness:.28,flatShading:true})
 const slate=new T.MeshStandardMaterial({color:0x354763,metalness:.24,roughness:.38,flatShading:true})
 const teal=new T.MeshStandardMaterial({color:0x1a8f9d,emissive:0x063344,roughness:.23,flatShading:true})
 const glow=new T.MeshBasicMaterial({color:0x86fffc})
 const drum=(a,b,h,y,m)=>solid(beacon,new T.CylinderGeometry(a,b,h,8),m,y)
 drum(.06,.28,.45,.45,teal)
 drum(.28,.13,.64,-.095,slate)
 drum(.135,.025,.31,-.59,teal)
 for(const [y,r] of [[.24,.297],[.193,.29],[-.422,.155],[-.466,.146],[.675,.079]]){
  drum(r,r,.028,y,brass)
 }
 drum(.288,.283,.015,.217,glow)
 solid(beacon,new T.OctahedronGeometry(.115),glow,.84).scale.y=1.3
 for(let j=0;j<8;j++){
  const arm=new T.Group();beacon.add(arm);arm.rotation.y=j*Math.PI/4
  const rib=solid(arm,new T.BoxGeometry(.018,.656,.018),brass,-.096)
  rib.position.z=.208;rib.rotation.x=.23
  const facet=solid(arm,new T.OctahedronGeometry(.08),teal,.037)
  facet.scale.set(.72,2.2,.7);facet.position.z=.35
  const jewel=solid(arm,new T.OctahedronGeometry(.023),glow,.05)
  jewel.position.z=.41
 }
 for(const r of [.25,.5,.74,1,1.25,1.5,1.75,2,2.5,3]){
  const circle=solid(base,new T.RingGeometry(r-.004,r,96),new T.MeshBasicMaterial({color:0x6585a1,side:T.DoubleSide,transparent:true,opacity:.33}),-1.1)
  circle.rotation.x=-Math.PI/2
 }
 const pixels=new Uint8Array(128*128*4)
 for(let i=0;i<128*128;i++){
  const x=(i%128-63.5)/64,y=(Math.floor(i/128)-63.5)/64
  const core=Math.exp(-6*(x*x+y*y))
  const streak=Math.exp(-9*Math.abs(x*y)-45*Math.min(Math.abs(x),Math.abs(y)))
  pixels.set([255,255,255,Math.round(255*Math.min(1,(.54*core+.85*streak)*Math.max(0,1-x*x-y*y)))],i*4)
 }
 const gleam=new T.DataTexture(pixels,128,128)
 gleam.needsUpdate=true;gleam.magFilter=T.LinearFilter
 const light=new T.Sprite(new T.SpriteMaterial({map:gleam,color:0x46faff,blending:T.AdditiveBlending,depthWrite:false}))
 light.scale.setScalar(.8);light.position.y=.84;light.renderOrder=3;base.add(light)
 const particles=[]
 for(let i=1;i<=520;i++){
  const a=i*2.39996,d=1.6+(i*17%1199)/380
  particles.push(d*Math.cos(a),3*Math.sin(i*123.4),d*Math.sin(a))
 }
 base.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(particles,3)),new T.PointsMaterial({size:.012,color:0xa9d6fa,transparent:true,opacity:.6})))
 const materials=[0xff5820,0xff943e,0xff4822].map(color=>new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color(color)}},
  vertexShader:`varying float facing;
   void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    facing=dot(normalize(normalMatrix*normal),normalize(-v.xyz));
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`uniform vec3 tint;
   varying float facing;
   void main(){
    float k=abs(facing);
    vec3 c=mix(tint,vec3(1.,.9,.61),pow(k,6.));
    gl_FragColor=vec4(c,.53+.4*k);
    #include <colorspace_fragment>
   }`,
  transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
 }))
 // Write only the beacon silhouette. Test each ring against it before blending.
 const mark={stencilWrite:true,stencilRef:1,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp}
 const reject={stencilWrite:true,stencilRef:0,stencilFunc:T.EqualStencilFunc,stencilWriteMask:0}
 for(const mat of [teal,glow,brass,slate])Object.assign(mat,mark)
 let protectedView=false
 $('#guard').onclick=()=>{
  protectedView=!protectedView
  for(const mat of materials)Object.assign(mat,reject,{stencilWrite:protectedView})
  $('#guard').setAttribute('aria-pressed',String(protectedView))
  draw()
 }
 let layout=3,profile='thin',yaw=32,pitch=17
 function rebuild(){
  while(pulse.children.length){const m=pulse.children[0];pulse.remove(m);m.geometry.dispose()}
  const normals=layout===1?[[0,1,0]]:layout===2?[[0,Math.sqrt(.75),-.5],[0,Math.sqrt(.75),.5]]:[[1,0,0],[0,1,0],[0,0,1]]
  const [major,width,height]=profile==='thin'?[135,5,3]:[100,40,8]
  normals.forEach((v,i)=>{
   const n=new T.Vector3(...v)
   const u=new T.Vector3().crossVectors(n,Math.abs(n.z)<.95?new T.Vector3(0,0,1):new T.Vector3(1,0,0)).normalize()
   const g=new T.TorusGeometry(major/140,width/140,12,48/layout)
   g.scale(1,1,height/width)
   g.applyMatrix4(new T.Matrix4().makeBasis(u,n.clone().cross(u),n))
   solid(pulse,g,materials[i])
  })
  for(const b of document.querySelectorAll('[data-n],[data-width]'))b.setAttribute('aria-pressed',String(b.dataset.n===String(layout)||b.dataset.width===profile))
 }
 pulse.position.z=-.25
 // Depth-test a solid color pass against the same beacon from this camera.
 const target=new T.WebGLRenderTarget(256,256,{stencilBuffer:true})
 const id=new T.MeshBasicMaterial({color:0xff0000,side:T.DoubleSide})
 const mask=new Uint8Array(256*256*4)
 function count(){
  renderer.render(scene,camera)
  renderer.readRenderTargetPixels(target,0,0,256,256,mask)
  let n=0
  for(let i=0;i<mask.length;i+=4)if(mask[i])n++
  return n
 }
 function measure(){
  const aspect=camera.aspect
  camera.aspect=1;camera.updateProjectionMatrix()
  renderer.setRenderTarget(target)
  base.visible=false;scene.overrideMaterial=id
  pulse.visible=false
  const total=count()
  pulse.visible=true;beacon.visible=false
  const rings=count()
  beacon.visible=true
  // The beacon writes red first. Nearer ring pixels replace red with green.
  renderer.autoClear=false
  renderer.state.buffers.stencil.setMask(255)
  renderer.clear()
  Object.assign(id,mark,{stencilWriteMask:255})
  pulse.visible=false;renderer.render(scene,camera)
  pulse.visible=true;beacon.visible=false;id.color.setHex(0x00ff00)
  Object.assign(id,reject,{stencilWrite:protectedView,stencilZPass:T.KeepStencilOp})
  const hidden=total-count()
  id.stencilWrite=false
  renderer.state.buffers.stencil.setMask(255)
  beacon.visible=true;id.color.setHex(0xff0000)
  renderer.autoClear=true;renderer.setRenderTarget(null)
  scene.overrideMaterial=null;base.visible=true
  camera.aspect=aspect;camera.updateProjectionMatrix()
  const pct=100*hidden/total
  $('#amount').textContent=pct.toFixed(1)+'%'
  $('#meter i').style.width=pct+'%'
  $('#info').textContent=hidden.toLocaleString('en-US')+' of '+total.toLocaleString('en-US')+' target pixels · '+rings.toLocaleString('en-US')+' ring pixels'
 }
 let timer,playing=false,request=0,paused=false
 function draw(final=true){
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180,d=5.4/Math.min(1,camera.aspect)
  camera.position.set(d*Math.sin(a)*Math.cos(b),d*Math.sin(b),d*Math.cos(a)*Math.cos(b))
  camera.lookAt(0,0,0)
  const t=Math.max(0,(Number(time.value)-303)/14.4)
  pulse.scale.setScalar(1.4*(.3+10*Math.sqrt(t))/10.3)
  $('#frame').textContent='Frame '+Number(time.value).toFixed(1)
  $('#angle').textContent=Math.round((yaw%360+360)%360)%360+'° yaw · '+Math.round(pitch)+'° elevation'
  renderer.state.buffers.stencil.setMask(255)
  renderer.render(scene,camera)
  clearTimeout(timer)
  if(final)measure()
  else{
   $('#amount').textContent='…'
   $('#info').textContent='Release or pause to measure'
   $('#meter i').style.width='0'
   timer=setTimeout(measure,120)
  }
 }
 function stop(hold=false){
  paused=hold
  cancelAnimationFrame(request);playing=false;$('#play').textContent=hold?'Resume':'Play pulse'
 }
 $('#play').onclick=()=>{
  if(playing){stop(true);draw();return}
  playing=true;$('#play').textContent='Pause'
  const start=performance.now()-(paused?(Number(time.value)-303)/.024:0)
  function tick(now){
   const f=303+(now-start)*.024
   time.value=Math.min(317.4,f)
   if(f>=317.4){stop();draw();return}
   draw(false);request=requestAnimationFrame(tick)
  }
  request=requestAnimationFrame(tick)
 }
 $('#peak').onclick=()=>{stop();time.value=310;draw()}
 time.oninput=()=>{stop();draw(false)}
 time.onchange=()=>draw()
 for(const b of document.querySelectorAll('[data-n],[data-width]'))b.onclick=()=>{
  if(b.dataset.n)layout=Number(b.dataset.n)
  else profile=b.dataset.width
  rebuild();draw()
 }
 $('#reset').onclick=()=>{yaw=32;pitch=17;draw()}
 let drag
 function rotate(x,y){yaw+=x;pitch=Math.max(-89,Math.min(89,pitch+y));draw(false)}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e}
 canvas.onpointermove=e=>{
  if(drag?.pointerId!==e.pointerId)return
  rotate((drag.clientX-e.clientX)*.55,(e.clientY-drag.clientY)*.45);drag=e
 }
 canvas.onlostpointercapture=()=>{drag=null;draw()}
 canvas.onkeydown=e=>{
  const d={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[e.key]
  if(d){e.preventDefault();rotate(...d)}
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setSize(w,h,false)
  camera.aspect=w/h;camera.updateProjectionMatrix();draw()
 }
 rebuild();resize()
 new ResizeObserver(resize).observe(canvas)
}

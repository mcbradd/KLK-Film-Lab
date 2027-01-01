import * as T from '../vendor/three.js'
import {sample,triangles,segments,rows,last,ball,radius,markers} from './solve.mjs'

const $ = id => document.getElementById(id)
const stage = $('stage'), canvas = stage.querySelector('canvas')
const ctx = canvas.getContext('webgl2',{alpha:true,antialias:true})
const panes = document.querySelectorAll('.viewport')
const views = {front:[34,12],back:[155,12],reset:[-38,22]}
let frame = 64, yaw = views.reset[0], pitch = views.reset[1], playing = false, handle
function pause() {
  cancelAnimationFrame(handle)
  playing = false
  $('play').textContent = 'Play'
  $('reverse').textContent = 'Reverse'
}
function fail() {
  pause()
  stage.hidden = $('tools').hidden = $('controls').hidden = true
  $('failure').hidden = false
}
function setup() {
  const renderer = new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  renderer.autoClear = false
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,1,300)
  const mesh = new T.BufferGeometry()
  mesh.setIndex(triangles)
  const pos = new T.BufferAttribute(new Float32Array(rows*(segments+1)*3),3)
  const uv = []
  for (let row=0; row<rows; row++) {
    for (let col=0; col<=segments; col++) uv.push(col/segments,row/(rows-1))
  }
  mesh.setAttribute('position',pos)
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const fabric = new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 n;
      varying vec2 st;
      void main(){
        st=uv;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n;
      varying vec2 st;
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
        vec3 light=normalize(vec3(-.4,.75,.8));
        float diff=max(0.,dot(N,light));
        float glint=pow(max(0.,dot(N,normalize(light+vec3(0.,0.,1.)))),18.);
        float weave=.95+.05*sin(st.x*402.12)*sin(st.y*175.93);
        vec3 col=vec3(.09,.5,.56)*weave*(.42+.82*diff)+vec3(.22)*glint;
        float hem=min(st.y,1.-st.y);
        col=mix(vec3(.08,.25,.34)*(.75+diff),col,smoothstep(.04,.085,hem));
        float seam=min(st.x,1.-st.x);
        col=mix(col,vec3(1.,.67,.2)*(.6+diff*.45),1.-smoothstep(.003,.006,seam));
        float witness=length((st-vec2(.5))*vec2(6.73,1.));
        col=mix(col,vec3(.69,.95,.82)*(.64+.4*diff),1.-smoothstep(.12,.15,witness));
        gl_FragColor=vec4(col,1.);
      }`
  })
  const tube = new T.Mesh(mesh,fabric)
  tube.frustumCulled = false
  const sphere = new T.Mesh(new T.SphereGeometry(ball,48,32),
    new T.MeshPhongMaterial({color:0xff8c40,opacity:.56,transparent:true,depthWrite:false,
      specular:0xffeace,shininess:30}))
  const sun = new T.DirectionalLight(0xfff3e4,2.2)
  sun.position.set(-30,70,65)
  scene.add(tube,sphere,sun,new T.HemisphereLight(0xfffbf3,0x7591b3,1.4))
  // Small white witnesses stay at the original radius. Compare them to the mint witness.
  const marker = new T.SphereGeometry(.54,12,8)
  const white = new T.MeshBasicMaterial({color:0xffffff})
  for (const z of [-radius,radius]) {
    for (const y of [-7,7]) {
      const dot = new T.Mesh(marker,white)
      dot.position.set(0,y,z)
      scene.add(dot)
    }
  }
  function render() {
    const heading = yaw*Math.PI/180, elevation = pitch*Math.PI/180
    camera.position.set(140*Math.sin(heading)*Math.cos(elevation),140*Math.sin(elevation),140*Math.cos(heading)*Math.cos(elevation))
    camera.lookAt(0,0,0)
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    const box = canvas.getBoundingClientRect()
    const method = $('method').value
    $('left').textContent = $('method').selectedOptions[0].textContent
    panes.forEach((pane,i)=>{
      const b = pane.getBoundingClientRect()
      const dims = [b.left-box.left,box.bottom-b.bottom,b.width,b.height].map(Math.round)
      renderer.setViewport(...dims)
      renderer.setScissor(...dims)
      // The far edge of the ball reaches 50 mm. Keep it in view even from above.
      const span = Math.max(72,104*b.height/b.width,24+80*Math.abs(Math.sin(elevation)))
      camera.top = span/2
      camera.bottom = -span/2
      camera.left = -span*b.width/(2*b.height)
      camera.right = -camera.left
      camera.updateProjectionMatrix()
      const {points,center} = sample(frame,i?'spread':method)
      pos.array.set(points)
      pos.needsUpdate = true
      mesh.computeVertexNormals()
      // Match normals across duplicate vertices only when both sides meet.
      const normal = mesh.getAttribute('normal')
      const a = new T.Vector3(),bNormal = new T.Vector3()
      for (let row=0; row<rows; row++) {
        const start = row*(segments+1), end = start+segments
        if (Math.abs(points[start*3+2]-points[end*3+2])>1e-8) continue
        a.fromBufferAttribute(normal,start).add(bNormal.fromBufferAttribute(normal,end)).normalize()
        for (const j of [start,end]) normal.setXYZ(j,a.x,a.y,a.z)
      }
      sphere.position.set(...center)
      renderer.render(scene,camera)
      const {opposite,seam} = markers(points)
      const note = method==='unwrapped' ? 'Seam gap '+seam.toFixed(2) : 'Far side '+opposite.toFixed(2)
      $(i?'second':'first').textContent = method==='local'
        ? (i?'14.32%':'55.96%')+' max edge change'
        : note+' mm'
    })
    stage.dataset.frame = frame
    stage.dataset.yaw = yaw
    stage.dataset.pitch = pitch
    $('count').textContent = frame+' / '+last
    $('frame').value = frame
    for (const [id,view] of Object.entries(views)) {
      $(id).setAttribute('aria-pressed',String(yaw===view[0] && pitch===view[1]))
    }
  }
  function seek(f) {
    pause()
    frame = f
    render()
  }
  function play(direction) {
    if (playing) return pause()
    if (direction===1 && frame===last) frame = 0
    if (direction===-1 && frame===0) frame = last
    const anchor = performance.now(), origin = frame
    playing = true
    $(direction===1?'play':'reverse').textContent = 'Pause'
    function tick(t) {
      if (!playing) return
      const elapsed = Math.max(0,t-anchor)
      frame = Math.max(0,Math.min(last,origin+direction*Math.floor(elapsed*24/1000)))
      render()
      if (frame===0 && direction<0 || frame===last && direction>0) pause()
      else handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
  }
  $('play').onclick = ()=>play(1)
  $('reverse').onclick = ()=>play(-1)
  $('peak').onclick = ()=>seek(64)
  $('frame').oninput = e=>seek(Number(e.target.value))
  $('frame').onpointerdown = pause
  $('method').onchange = ()=>{
    if ($('method').value==='unwrapped') $('front').click()
    else render()
  }
  for (const [id,view] of Object.entries(views)) {
    $(id).onclick = ()=>{
      ;[yaw,pitch] = view
      render()
    }
  }
  stage.onkeydown = e=>{
    if (e.key==='ArrowLeft') yaw-=10
    else if (e.key==='ArrowRight') yaw+=10
    else if (e.key==='ArrowUp') pitch=Math.min(85,pitch+10)
    else if (e.key==='ArrowDown') pitch=Math.max(-85,pitch-10)
    else if (e.key==='Home') $('reset').click()
    else if (e.key===' ') play(1)
    else return
    e.preventDefault()
    render()
  }
  let drag
  stage.onpointerdown = e=>{
    if (!e.isPrimary) return
    stage.setPointerCapture(e.pointerId)
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch}
  }
  stage.onpointermove = e=>{
    if (drag?.id!==e.pointerId) return
    yaw = drag.yaw + (e.clientX-drag.x)*360/stage.clientWidth
    pitch = Math.max(-85,Math.min(85,drag.pitch+(e.clientY-drag.y)*.3))
    render()
  }
  stage.onlostpointercapture = ()=>{drag=undefined}
  stage.addEventListener('touchmove',e=>{
    if (!drag || !e.cancelable || e.touches.length!==1) return
    const finger = e.touches[0]
    const dx = Math.abs(finger.clientX-drag.x), dy = Math.abs(finger.clientY-drag.y)
    if (Math.max(dx,dy)<4) return
    drag.horizontal ??= dx>dy
    if (drag.horizontal) e.preventDefault()
  },{passive:false})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()})
  stage.hidden = $('tools').hidden = $('controls').hidden = false
  $('failure').hidden = true
  const resize = ()=>{
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    render()
  }
  resize()
  new ResizeObserver(resize).observe(stage)
}
if(ctx) try {setup()} catch(error) {fail();console.error(error)}

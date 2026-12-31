const canvas = document.querySelector('canvas')
const gl = canvas.getContext('webgl2', {antialias:true})
const program = gl.createProgram()
function shader(type, source) {
  const module = gl.createShader(type)
  gl.shaderSource(module, '#version 300 es\n' + source)
  gl.compileShader(module)
  if (!gl.getShaderParameter(module, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(module))
  gl.attachShader(program, module)
}
shader(gl.VERTEX_SHADER, `
layout(location=0) in vec3 center;
layout(location=1) in vec3 normal;
layout(location=2) in float lane;
uniform vec2 orbit, scale;
uniform float radius;
out vec3 n;
out float hue;
vec3 rotate(vec3 p) {
  float a=orbit.x,b=orbit.y;
  vec3 q=vec3(cos(a)*p.x-sin(a)*p.z,p.y,sin(a)*p.x+cos(a)*p.z);
  return vec3(q.x,cos(b)*q.y-sin(b)*q.z,sin(b)*q.y+cos(b)*q.z);
}
void main(){
  vec3 p=rotate(center+normal*radius);
  gl_Position=vec4(p.xy*scale,-p.z/3.,1.);
  n=rotate(normal);
  hue=lane;
}`)
shader(gl.FRAGMENT_SHADER, `
precision highp float;
in vec3 n;
in float hue;
uniform int pass;
out vec4 color;
void main(){
  vec3 v=normalize(n);
  float face=abs(v.z);
  vec3 tint=mix(vec3(.04,.83,1.),vec3(1.,.24,.06),hue);
  if(pass==0){
    float spec=pow(max(0.,dot(v,normalize(vec3(-.6,.6,1.)))),16.);
    color=vec4(vec3(.035,.06,.1)+.12*spec+.09*(1.-face),1.);
  } else if(pass==1){
    color=vec4(tint*pow(face,4.)*.12,1.);
  } else {
    color=vec4(tint*(.38+.62*face)+vec3(.77)*pow(face,9.),1.);
  }
}`)
gl.linkProgram(program)
if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
gl.useProgram(program)
const uniform = name => gl.getUniformLocation(program,name)
const orbit = uniform('orbit'), scale = uniform('scale'), radius = uniform('radius'), pass = uniform('pass')
const tau = 2*Math.PI
function mesh(sides, core=false) {
  const vertices = [], indices = []
  const rings = core ? 2 : 96
  for (let lane=0; lane<(core ? 1 : 16); lane++) {
    for (let i=0; i<rings; i++) {
      const a = 3*i/95 + lane*tau/16
      const x = Math.cos(a), z = Math.sin(a), length = Math.hypot(1,.35)
      const start = vertices.length/7
      for (let j=0; j<sides; j++) {
        const angle = tau*j/sides
        const u = Math.cos(angle), v = Math.sin(angle)
        if (core) vertices.push(.83*u,1.8*(2*i-1),.83*v,u,0,v,0)
        else vertices.push(x,.35*(3*i/95-1.5)+.19*(lane-7.5),z,x*u+.35*z*v/length,-v/length,z*u-.35*x*v/length,lane/15)
        if (i) {
          const p=start+j, q=start+(j+1)%sides
          indices.push(p-sides,q-sides,p,p,q-sides,q)
        }
      }
    }
  }
  if (core) {
    for (const offset of [0,sides]) {
      const start = vertices.length/7
      for (let j=0;j<sides;j++) {
        const index = (offset+j)*7
        vertices.push(...vertices.slice(index,index+3),0,offset?1:-1,0,0)
      }
      for (let j=1;j<sides-1;j++) indices.push(start,start+j,start+j+1)
    }
  }
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
  for (const [index,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]) {
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index,size,gl.FLOAT,false,28,offset)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
  return {vao,count:indices.length}
}
const core = mesh(96,true)
const tubes = {8:mesh(8),12:mesh(12)}
const buttons = [document.querySelector('#eight'),document.querySelector('#twelve')]
let sides=8, yaw=-2.5, pitch=-.12
gl.clearColor(.031,.055,.094,1)
gl.enable(gl.DEPTH_TEST)
gl.blendFunc(gl.ONE,gl.ONE)
function draw(geometry, layer, width) {
  gl.uniform1i(pass,layer)
  gl.uniform1f(radius,width)
  gl.bindVertexArray(geometry.vao)
  gl.drawElements(gl.TRIANGLES,geometry.count,gl.UNSIGNED_SHORT,0)
}
function render(showCore=true,showTubes=true) {
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniform2f(orbit,yaw,pitch)
  if (showCore) draw(core,0,0)
  if (showTubes) {
    gl.enable(gl.BLEND)
    gl.depthMask(false)
    draw(tubes[sides],1,.13)
    gl.depthMask(true)
    draw(tubes[sides],2,.04)
    gl.disable(gl.BLEND)
  }
}
function select(value) {
  sides=value
  buttons.forEach((button,index)=>button.setAttribute('aria-pressed',value===[8,12][index]))
  document.querySelector('#count').textContent = (tubes[value].count/3).toLocaleString('en-US')+' tube triangles'
  render()
}
function move(dx,dy) {
  yaw+=dx
  pitch=Math.min(1.55,Math.max(-1.55,pitch+dy))
  render()
}
buttons[0].onclick=()=>select(8)
buttons[1].onclick=()=>select(12)
document.querySelector('#reset').onclick=()=>{
  yaw=-2.5
  pitch=-.12
  render()
}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
  if (canvas.hasPointerCapture(e.pointerId)) move(e.movementX*.009,e.movementY*.009)
}
canvas.onkeydown=e=>{
  const delta = {ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key]
  if (delta) {
    e.preventDefault()
    move(...delta)
  }
}
new ResizeObserver(()=>{
  canvas.width=Math.round(canvas.clientWidth*devicePixelRatio)
  canvas.height=Math.round(canvas.clientHeight*devicePixelRatio)
  gl.viewport(0,0,canvas.width,canvas.height)
  const size=Math.min(canvas.width/2.7,canvas.height/4.8)
  gl.uniform2f(scale,2*size/canvas.width,2*size/canvas.height)
  render()
}).observe(canvas)
select(8)

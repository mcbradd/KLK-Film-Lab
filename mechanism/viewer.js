const $=s=>document.querySelector(s),canvas=$('canvas'),range=$('input'),meter=$('#meter')
const rows=await (await fetch('./links.json')).json()
const gl=canvas.getContext('webgl2',{antialias:true,alpha:true})
if(!gl){$('#note').textContent='WebGL 2 is required for the 3D view';throw Error('No WebGL')}
const program=gl.createProgram()
for(const [kind,src] of [[gl.VERTEX_SHADER,`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 hue;
uniform vec2 yawPitch, zoom;
uniform vec3 target;
out vec3 rgb,eye;
void main(){
 vec3 p=pos-target;
 vec2 c=cos(yawPitch),s=sin(yawPitch);
 p.xz=mat2(c.x,-s.x,s.x,c.x)*p.xz;
 p.yz=mat2(c.y,-s.y,s.y,c.y)*p.yz;
 gl_Position=vec4(p.xy*zoom,-p.z/400.,1.);
 rgb=hue;eye=p;
}`],[gl.FRAGMENT_SHADER,`
precision highp float;
in vec3 rgb,eye;
out vec4 color;
void main(){
 vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
 float d=dot(n,normalize(vec3(-.4,.7,1.)));
 color=vec4(rgb*(.52+.55*max(0.,d))+.42*pow(max(0.,n.z),18.),1.);
}`]]){
 const shader=gl.createShader(kind)
 gl.shaderSource(shader,'#version 300 es\n'+src);gl.compileShader(shader)
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
 gl.attachShader(program,shader)
}
gl.linkProgram(program)
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}
const uniform=k=>gl.getUniformLocation(program,k),colors=['#ff7553','#5cd8ee','#ffd367']
const sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=a=>a.map(x=>x/Math.hypot(...a))
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const length=([,a,b])=>Math.hypot(...sub(a,b))
let side='left',yaw=.88,pitch=.84,width=1,playing=false,start
const toRgb=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
function rod(vertices,[label,start,end,r,t]){
 const axis=unit(sub(end,start)),u=unit(cross([0,1,0],axis)),v=cross(axis,u)
 const color=toRgb(label.startsWith('arm')?colors[+label[4]-1]:'#b5bdcf')
 const [a,b]=[start,end].map((p,k)=>Array.from({length:8},(_,j)=>p.map((x,i)=>x+width*(k?t:r)*(u[i]*Math.cos(j*Math.PI/4)+v[i]*Math.sin(j*Math.PI/4)))))
 for(let i=0;i<8;i++){
  const j=(i+1)%8
  for(const p of [a[i],a[j],b[j],a[i],b[j],b[i],start,a[j],a[i],end,b[i],b[j]])vertices.push(...p,...color)
 }
}
const selected=links=>side==='both'?links:links.filter(r=>r[0].endsWith(side==='left'?'L':'R'))
const arms=links=>selected(links).filter(r=>r[0].startsWith('arm'))
function chart(){
 const list=arms(rows[0][1])
 meter.innerHTML=list.map((_,k)=>'<polyline stroke="'+colors[k%3]+'" '+(k>=3?'stroke-dasharray="4 3"':'')+' points="'+rows.map(([,links],i)=>[i/285*1000,63-1.2*length(arms(links)[k])].join(',')).join(' ')+'"/>').join('')+'<line y1="0" y2="65"/>'
 $('dl').innerHTML=list.map(([label],k)=>'<div style="--ink:'+colors[k%3]+'"><dt>'+label+'</dt><dd></dd></div>').join('')
}
function draw(){
 const i=(+range.value-155)*2,[frame,links]=rows[i],arr=[],visible=selected(links)
 visible.forEach(r=>rod(arr,r))
 const dpr=Math.min(2,devicePixelRatio),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr)
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const rail=visible[1],center=rail[1].map((x,k)=>(x+rail[2][k])/2)
 center[0]=side==='both'?0:center[0]+(side==='left'?1:-1)*rail[3]*19
 const size=side==='both'?Math.min(w/350,h/310):Math.min(w,h)/146
 gl.uniform2f(uniform('zoom'),2*size/w,2*size/h)
 gl.uniform2f(uniform('yawPitch'),yaw,pitch)
 gl.uniform3fv(uniform('target'),center)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW)
 gl.drawArrays(gl.TRIANGLES,0,arr.length/6)
 const cursor=$('#meter line')
 for(const k of ['x1','x2'])cursor.setAttribute(k,i/285*1000)
 const values=arms(links)
 document.querySelectorAll('dd').forEach((dd,k)=>dd.textContent=length(values[k]).toFixed(2)+' mm')
 $('output').textContent='F '+frame.toFixed(1)
 $('#note').textContent=(side==='both'?'Both · dashed right':side)+' / '+arr.length/18+' triangles · '+width+'× width'
}
const stop=()=>{playing=false;$('#play').textContent='Play'}
const seek=f=>{stop();range.value=f;draw()}
for(const k of ['left','right','both'])$('#'+k).onclick=()=>{
 side=k
 for(const id of ['left','right','both'])$('#'+id).setAttribute('aria-pressed',id===side)
 chart();draw()
}
$('#thick').onclick=e=>{width=4-width;e.target.setAttribute('aria-pressed',width===3);draw()}
$('#fit').onclick=()=>{yaw=.88;pitch=.84;draw()}
range.oninput=()=>seek(range.value)
for(const b of document.querySelectorAll('[data-frame]'))b.onclick=()=>seek(b.dataset.frame)
function tick(t){
 if(!playing)return
 range.value=155+Math.floor((t-start)*.048+1e-6)%286/2
 draw();requestAnimationFrame(tick)
}
$('#play').onclick=()=>{
 if(playing)return stop()
 playing=true;start=performance.now()-(range.value-155)*1000/24
 $('#play').textContent='Pause';requestAnimationFrame(tick)
}
function drag(el,fn){
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);fn(e,0,0)}
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))fn(e,e.movementX,e.movementY)}
}
drag(canvas,(_,dx,dy)=>{yaw+=dx*.01;pitch-=dy*.01;draw()})
drag(meter,e=>seek(155+Math.round(285*(e.clientX-meter.getBoundingClientRect().left)/meter.clientWidth)/2))
canvas.onkeydown=e=>{
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault();yaw+=.1*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));pitch+=.1*((e.key==='ArrowUp')-(e.key==='ArrowDown'));draw()
}
window.onresize=draw;chart();draw()

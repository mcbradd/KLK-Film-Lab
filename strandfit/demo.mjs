import {pack,pose,probes,links,sub,plus,mul,dot,mag} from './strand.mjs'
const ids=['source','angular','endpoint'],names=['Original','Angle','Joint']
const streams=ids.map(pack),sphere=probes(streams[0])[48]
const by=id=>document.getElementById(id)
const view=by('view'),ctx=view.getContext('2d',{alpha:false,willReadFrequently:true}),yaw=by('yaw'),time=by('time')
const {PI,sin,cos,min,max,abs}=Math
let selected=2,id,start,base,playing=false
const controls=ids.map((method,k)=>{
  const row=by('rows').insertRow()
  const button=document.createElement('button')
  button.textContent=names[k]
  button.id=method;button.onclick=()=>{selected=k;draw()}
  row.insertCell().append(button)
  return {row,button,tip:row.insertCell(),gap:row.insertCell()}
})

function nearest(chain){
  let result={distance:Infinity}
  for(let j=0;j<links;j++){
    const p=chain[j],delta=sub(chain[j+1],p)
    const u=max(0,min(1,dot(sub(sphere.center,p),delta)/dot(delta,delta)))
    const point=plus(p,mul(delta,u))
    const distance=mag(sub(point,sphere.center))
    if(distance<result.distance)result={distance,point,link:j+1,gap:distance-12}
  }
  return result
}

function paint(chain,hit){
  const w=view.clientWidth,h=view.clientHeight,dpr=min(3,window.devicePixelRatio||1)
  if(view.width!==Math.round(w*dpr)||view.height!==Math.round(h*dpr)){
    view.width=Math.round(w*dpr);view.height=Math.round(h*dpr)
  }
  ctx.setTransform(view.width/w,0,0,view.height/h,0,0)
  const a=Number(yaw.value)*PI/180
  const xs=[...chain,sphere.center].map(([x,y,z])=>x*cos(a)-z*sin(a))
  const mid=(min(...xs)+max(...xs))*.5
  const scale=min((h-46)/188,(w-66)/max(145,max(...xs)-min(...xs)))
  const project=([x,y,z])=>[w/2+(x*cos(a)-z*sin(a)-mid)*scale,23-y*scale,x*sin(a)+z*cos(a)]
  const circle=([x,y],r,fill,stroke,width=1)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,PI*2)
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  const line=(p,q,color,width=1)=>{
    ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1])
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
  }
  const c=project(sphere.center),r=12*scale,point=project(hit.point)
  const color=hit.gap<0?'#ff91a0':'#80e1d4'
  const light=ctx.createRadialGradient(c[0],c[1],0,c[0],c[1],h*.8)
  light.addColorStop(0,'#223750');light.addColorStop(1,'#101827')
  ctx.fillStyle=light;ctx.fillRect(0,0,w,h)
  ctx.lineCap='round'
  for(let x=w/2%24;x<w;x+=24)for(let y=23;y<h;y+=24)circle([x,y],.85,'#8fa5bf42')
  const glow=ctx.createRadialGradient(c[0]-r*.37,c[1]-r*.49,0,c[0],c[1],r)
  glow.addColorStop(0,'#bdd5ff');glow.addColorStop(.4,'#7399d8')
  glow.addColorStop(.9,'#314e7f');glow.addColorStop(1,'#5674a3')
  circle(c,r,glow,'#9ebae8',1.2)
  const points=chain.map(project)
  for(let i=0;i<links;i++){
    const p=points[i],q=points[i+1]
    const lit=max(0,min(1,(p[2]+70)/140))
    line(p,q,'#0d1827',5.4)
    line(p,q,'hsl(26,100%,'+(54+lit*27)+'%)',3.5)
    circle(p,2.2,'#ffdfb7','#7e462a',.65)
  }
  const first=points[0],tip=points.at(-1)
  circle(first,5,'#f8f6f2','#121622',1.3)
  circle(tip,4,'#ffae78','#141b25',1.4)
  ctx.font='600 12px system-ui';ctx.fillStyle='#d5dfec'
  ctx.fillText('Root',first[0]+11,first[1]+4)
  ctx.fillText('Tip',tip[0]+10,tip[1]+4)
  const left=point[0]>w-83||(point[0]>83&&point[0]<c[0]),side=left?-1:1
  const end=left?12:w-12
  const y=max(28,min(h-16,point[1]-12))
  const text='Link '+hit.link
  const elbow=[end-side*(ctx.measureText(text).width+7),y]
  line(point,elbow,color,1)
  ctx.fillStyle=color;ctx.textAlign=left?'left':'right'
  ctx.fillText(text,end,y+4)
  ctx.fillText(hit.gap<0?'Inside':'Clear',end,y+19)
  ctx.textAlign='left'
  circle(point,8.5,null,'#0b1421',4.5)
  circle(point,8.5,null,color,2.5)
  circle(point,2,color,'#0b1421')
  view.dataset.link=hit.link
  view.dataset.point=JSON.stringify(hit.point)
}

function draw(){
  const t=Number(time.value)
  const chains=streams.map(data=>pose(data,t)),hits=chains.map(nearest)
  controls.forEach(({row,button,tip,gap},k)=>{
    const d=hits[k].gap
    row.toggleAttribute('data-selected',selected===k)
    button.setAttribute('aria-pressed',String(selected===k))
    tip.textContent=k===0?'—':mag(sub(chains[k][links],chains[0][links])).toFixed(4)
    gap.textContent=(d>=0?'+':'−')+abs(d).toFixed(4)
    gap.className=d>=0?'clear':'hit'
  })
  const hit=hits[selected],d=hit.gap
  const limit=max(.2,...hits.map(h=>abs(h.gap)))
  const step=10**Math.floor(Math.log10(limit))
  const radius=Number(([1,2,5,10].find(n=>n*step>=limit)*step).toPrecision(2))
  by('left').textContent='−'+radius+' mm'
  by('right').textContent='+'+radius+' mm'
  by('marker').style.left=(50+50*d/radius)+'%'
  by('sample').textContent='Link '+hit.link+' is '+abs(d).toFixed(4)+' mm '+(d<0?'inside':'clear of')+' the sphere.'
  by('degrees').value=yaw.value+'°';by('frame').value=t.toFixed(3)
  paint(chains[selected],hit)
}
function pause(){
  playing=false;cancelAnimationFrame(id);by('play').textContent='Play'
}
function tick(now){
  const frame=(base+Math.floor(max(0,now-start)*.024))%48
  if(frame!==Number(time.value)){time.value=frame;draw()}
  id=requestAnimationFrame(tick)
}
by('play').onclick=()=>{
  if(playing){pause();return}
  base=Number(time.value);start=performance.now()
  playing=true;by('play').textContent='Pause';id=requestAnimationFrame(tick)
}
by('next').onclick=()=>{pause();time.value=Number(time.value)===48?.125:Number(time.value)+.125;draw()}
by('reset').onclick=()=>{pause();time.value=8.625;yaw.value=0;selected=2;draw()}
time.oninput=()=>{pause();draw()}
yaw.oninput=draw
let drag
view.onpointerdown=e=>{
  if(e.button!==0||drag)return
  drag={id:e.pointerId,x:e.clientX,start:Number(yaw.value)}
  view.setPointerCapture(e.pointerId)
}
view.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return
  const delta=Math.round((e.clientX-drag.x)*300/view.clientWidth)
  yaw.value=((drag.start+delta+180)%360+360)%360-180
  draw()
}
view.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
new ResizeObserver(draw).observe(view)
draw()

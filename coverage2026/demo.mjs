import {W,H,count,pupil,createRaster} from './raster.mjs'
const by=id=>document.getElementById(id)
const {abs,hypot,sin,cos,PI}=Math

function paint(canvas,mask,f){
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(W,H)
  const open=Math.min(1,Math.max(0,(abs(f-23)-1)/5))
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const dx=x+.5-W/2,dy=y+.5-H/2
    const aperture=open*15*(1-(dx/41)**2)
    const u=dx-7*sin(2*PI*f/count),radius=hypot(u,dy)
    const edge=abs(dy)-aperture
    let rgb=[47+dy*.36,66+dy*.47,89+dy*.55]
    if(abs(dx)<42&&edge<1.55){
      rgb=[18,26,39]
      if(edge<-.4){
        const shade=1-.22*Math.exp(edge/4)
        rgb=[241*shade,233*shade,210*shade]
        if(radius<15){
          const g=sin(32*Math.atan2(dy,u))*.1+.9
          rgb=radius>13.5?[77,44,32]:[235*g,147*g,77*g]
        }
        if(pupil(x+.5,y+.5,f))rgb=[27,36,54]
        if(hypot(u+4,dy-5)<2.5)rgb=[255,251,225]
      }
    }
    const m=mask[y*W+x]/255
    const index=((H-1-y)*W+x)*4
    for(let c=0;c<3;c++)image.data[index+c]=rgb[c]*(1-m)+[8,12,23][c]*m
    image.data[index+3]=255
  }
  ctx.putImageData(image,0,0)
}

function main(){
  const {multi,setup,read}=createRaster()
  const control=multi?'msaa':'center'
  if(!multi)by('base').textContent='Single sample per pixel'
  let running=false,started=0,startFrame=0,id
  const frame=()=>Number(by('time').value)
  function draw(){
    const f=frame(),yaw=Number(by('angle').value)
    setup(f,yaw)
    const left=read(control),right=read('filtered')
    paint(by('control'),left,f);paint(by('candidate'),right,f)
    const inspect=f===43&&yaw===-55&&!running
    document.querySelector('section').classList.toggle('inspect',inspect)
    by('detail').hidden=!inspect
    by('frame').value=f+' / 47'
    by('degrees').value=yaw+'°'
    if(running)by('stats').textContent='Pause to measure this frame'
    else {
      const ref=read('reference')
      if(inspect){
        const i=53*W+74
        const pct=m=>(100*m[i]/255).toFixed(1)+'%'
        by('detail').textContent='At the circled pixel, the dense reference covers '+pct(ref)+
          ', the control covers '+pct(left)+' and the filter covers '+pct(right)+
          '. A lower total error can hide a gap at a strand joint. Values can vary by device.'
      }
      const total=mask=>(mask.reduce((sum,v,i)=>sum+abs(v-ref[i]),0)/255).toFixed(2)
      by('stats').textContent='Control '+total(left)+' px  ·  Filter '+total(right)+' px'
    }
  }
  function tick(now){
    const f=(startFrame+Math.floor(Math.max(0,now-started)*24/1000))%count
    if(f!==frame()){by('time').value=f;draw()}
    id=requestAnimationFrame(tick)
  }
  function stop(){
    running=false;cancelAnimationFrame(id);by('play').textContent='Play'
  }
  by('play').onclick=()=>{
    if(running){stop();draw();return}
    running=true;by('play').textContent='Pause'
    started=performance.now();startFrame=frame()
    id=requestAnimationFrame(tick)
  }
  by('time').oninput=()=>{stop();draw()}
  by('angle').oninput=draw
  by('failure').onclick=()=>{stop();by('time').value=43;by('angle').value=-55;draw()}
  by('blink').onclick=()=>{stop();by('time').value=23;draw()}
  by('reset').onclick=()=>{stop();by('time').value=12;by('angle').value=0;draw()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();draw()}})
  draw()
}
try{main()}catch(e){
  by('status').textContent=e.message+' The recorded measurements are available below.'
  by('stats').textContent='Live comparison unavailable'
  document.querySelectorAll('button,input').forEach(el=>el.disabled=true)
}

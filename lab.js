const $=s=>document.querySelector(s)
const studies={playback:'Film capture',rig:'Film data',contact:'Simulation',cloth:'Simulation',trails:'Geometry',sync:'Simulation',transport:'Browser trace',orbit:'Film capture',gaze:'Film data',wings:'Film data',strip:'Simulation',texture:'Film data',webp:'Browser trace'}
const load=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.json()}
const all=await Promise.all(Object.keys(studies).map(async id=>({id,...await load(id+'/study.json')})))
const rows=(await load('playback/result.json')).runs[0].rows
const seek=$('#seek'), c=$('canvas'),ctx=c.getContext('2d')
const byFrame=Array.from({length:361},(_,n)=>rows.reduce((a,b)=>Math.abs(b[0]-n)<Math.abs(a[0]-n)?b:a))
function draw(){
 const w=c.clientWidth,h=c.clientHeight,f=+seek.value
 c.width=w*2;c.height=h*2;ctx.scale(2,2)
 const at=n=>byFrame[n]
 const max=Math.max(...rows.map(r=>r[3]))
 for(let i=0;i<=360;i+=2){
  const x=i*(w-2)/360,y=h-at(i)[3]/max*(h-8)
  ctx.fillStyle=i<=f?'#ff583f':'#605453';ctx.fillRect(x,y,Math.max(1,w/180-0.65),h-y)
 }
 ctx.fillStyle='#fff';ctx.fillRect(f*(w-2)/360,0,2,h)
 $('#count').textContent=at(f)[3].toLocaleString('en-US')
 $('#frame').textContent='F '+String(f).padStart(3,'0')+' · '+at(f)[2]+' draws'
}
seek.oninput=draw;window.onresize=draw;c.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons){seek.value=Math.round(e.offsetX/c.clientWidth*360);draw()}};draw()
function add(parent,tag,text){const a=document.createElement(tag);a.textContent=text;parent.append(a);return a}
function nav(){
 const box=$('nav');box.replaceChildren()
 all.forEach((s,i)=>{
 if(!JSON.stringify(s).toLowerCase().includes($('#q').value.trim().toLowerCase()))return
 const a=add(box,'a','');a.href='#'+s.id;add(a,'small',String(i+1).padStart(2,'0'));add(a,'span',s.title)
 if(s.id===active)a.setAttribute('aria-current','page')
 a.onclick=()=>{if(innerWidth<741)setTimeout(()=>$('#study').scrollIntoView(),50)}
 })
 if(!box.children.length)add(box,'p','No match. Try “orbit” or “contact”.')
}
let active
function show(){
 const s=all.find(s=>s.id===location.hash.slice(1))||all[0];active=s.id;nav()
 $('.label').textContent=studies[s.id]+' / '+s.id
 $('h2').textContent=s.title;$('#question').textContent=s.question;$('.answer').textContent=s.finding
 $('#data').href=s.id+'/result.json';$('#code').href=s.id+'/test.mjs'
 const body=$('#body'),refs=$('#refs');body.replaceChildren();refs.replaceChildren()
 for(const [key,title] of Object.entries({method:'Experiment',limitation:'Limits',next:'Next test'})){add(body,'h3',title);add(body,'p',s[key])}
 for(const x of s.sources){const p=add(refs,'p','');add(p,'a',x.title+' ↗').href=x.url;p.append(' '+x.note)}
 const btn=$('button'),out=$('pre');out.hidden=true;btn.disabled=false;btn.textContent=['Simulation','Geometry'].includes(studies[s.id])?'Run test':'Analyze data'
 btn.onclick=async()=>{
 btn.disabled=true;out.hidden=false;out.textContent='Running…'
 const worker=new Worker('runner.js',{type:'module'})
 function finish(text){worker.terminate();if(active===s.id){out.textContent=text;btn.disabled=false}}
 worker.onmessage=e=>finish(JSON.stringify(e.data,null,2));worker.onerror=e=>finish('Error: '+e.message);worker.postMessage(s.id)
 }
}
$('#q').oninput=nav;window.onhashchange=show;show()

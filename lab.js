import {lessons} from './lessons.js'
import {paths} from './paths.js'
import {plot} from './plots.js'
const $=s=>document.querySelector(s)
const studies={playback:'Film capture',rig:'Film data',contact:'Simulation',cloth:'Simulation',trails:'Geometry',sync:'Simulation',transport:'Browser trace',orbit:'Film capture',gaze:'Film data',wings:'Film data',strip:'Simulation',texture:'Film data',webp:'Browser trace',cache:'Simulation',ground:'Simulation',grip:'Film data',elbow:'Film data',clock:'Browser trace',tubes:'GPU capture',hair:'Film data',blade:'Film data',wind:'Browser trace · 07',revision:'Film data · 06 vs 07',mount:'Film data · 07',hairfit:'Film data',studio:'MCP retrieval',drag:'Browser trace · 07',contrast:'Browser trace · 07',rim:'Browser trace · 07',edit:'Blender · 07',lens:'Browser trace · 07',clearance:'Film data · 07',delivery:'Browser trace · 07',quathair:'Film data · 07',turnlight:'Browser trace · 07',subhair:'Film data · 07',mute:'Browser trace · 07',combined:'Browser trace · 07',hinge:'Film data · 07',edge:'Browser trace · 07',layers:'Film data · 07',preference:'Browser trace · 07',sweep:'Browser trace · 07',spacing:'Film data · 08',take:'Browser + Blender · 08',retry:'Browser trace · 08',filament:'Blender · 08',fraction:'Browser + Blender · 08',strength:'Blender · 08',refit:'Tripo + Blender · 08',morph:'Three.js · 08',socket:'Film data · 08',modules:'Chrome + Blender · 09',carrier:'Browser trace · 09',prop:'Three.js + Blender · 09',actor:'Film data · 09',decoded:'Blender + glTF · 09',threads:'GPU capture · 09'}
const load=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.json()}
const entries=await Promise.allSettled(Object.keys(studies).map(async id=>({id,...await load(id+'/study.json')})))
const all=entries.filter(e=>e.status==='fulfilled').map(e=>e.value)
if(all.length!==entries.length)add($('aside'),'p','Some studies could not load. Reload to try again.')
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
  ctx.fillStyle=i<=f?'#ffb47b':'#46536c';ctx.fillRect(x,y,Math.max(1,w/180-0.65),h-y)
 }
 ctx.fillStyle='#fff';ctx.fillRect(f*(w-2)/360,0,2,h)
 $('#count').textContent=at(f)[3].toLocaleString('en-US')
 $('#frame').textContent='F '+String(f).padStart(3,'0')+' · '+at(f)[2]+' draws'
}
seek.oninput=draw;window.onresize=draw;c.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons){seek.value=Math.round(e.offsetX/c.clientWidth*360);draw()}};draw()
function add(parent,tag,text){const a=document.createElement(tag);a.textContent=text;parent.append(a);return a}
const byId=new Map(all.map(s=>[s.id,s]))
const linkTo=(box,id,prefix='')=>{
 const item=byId.get(id)
 if(!item)return
 const a=add(box,'a',prefix+item.title)
 a.href='#'+id
 a.onclick=()=>{
  $('#q').value=''
  if($('#area').value&&!paths.find(p=>p.area===$('#area').value).ids.includes(id))$('#area').value=''
  nav()
  setTimeout(()=>$('#study').scrollIntoView(),50)
 }
}
for(const group of paths){
 const block=add($('#routes'),'div','')
 add(block,'strong',group.area)
 add(block,'p',group.decision)
 linkTo(block,group.lead,'Evidence · ')
 add($('#area'),'option',group.area).value=group.area
}
$('#area').onchange=()=>{nav();const first=$('nav a');if(first)location.hash=first.hash}
function nav(){
 const box=$('nav');box.replaceChildren()
 const selected=paths.find(p=>p.area===$('#area').value)
 const list=selected?selected.ids.map(id=>byId.get(id)).filter(Boolean):all
 list.forEach(s=>{
 const i=all.indexOf(s)
 if(!(studies[s.id]+' '+JSON.stringify(s)).toLowerCase().includes($('#q').value.trim().toLowerCase()))return
 const a=add(box,'a','');a.href='#'+s.id;add(a,'small',String(i+1).padStart(2,'0'));add(a,'span',s.title)
 if(s.id===active)a.setAttribute('aria-current','page')
 a.onclick=()=>{if(innerWidth<741||$('#study').getBoundingClientRect().top<0)setTimeout(()=>$('#study').scrollIntoView(),50)}
 })
 $('#status').textContent=box.children.length+' of '+all.length+' studies'
 if(!box.children.length)add(box,'p','No match. Try “orbit” or “contact”.')
}
let active,task
function show(){
 task?.terminate()
 const s=all.find(s=>s.id===location.hash.slice(1))||all[0];active=s.id
 const group=paths.find(p=>p.ids.includes(active))
 if($('#area').value&&$('#area').value!==group.area)$('#area').value=''
 nav()
 const siblings=group.ids.filter(id=>byId.has(id))
 const position=siblings.indexOf(active)
 const related=$('#related');related.replaceChildren()
 add(related,'small',group.area+' · '+(position+1)+' of '+siblings.length)
 if(position)linkTo(related,siblings[position-1],'← ')
 if(position+1<siblings.length)linkTo(related,siblings[position+1],'→ ')
 $('.label').textContent=studies[s.id]+' / study '+String(all.indexOf(s)+1).padStart(2,'0')
 $('h2').textContent=s.title;$('#question').textContent=s.question;$('.answer').textContent=s.finding
 const lesson=lessons.find(item=>item.studies.includes(s.id))
 const example=$('.example')
 example.hidden=!lesson
 if(lesson){
  example.href='./#play/'+lesson.id
  example.replaceChildren()
  const image=add(example,'img','')
  image.src='stills/'+lesson.id+'.webp';image.alt=''
  add(example,'span','Try '+lesson.title.toLowerCase()+' in 3D')
 }
 $('#data').href=s.id+'/result.json';$('#code').href='https://github.com/mcbradd/KLK-Film-Lab/tree/main/'+s.id
 $('#demo').hidden=!['tubes','socket'].includes(s.id)
 $('#demo').href=s.id==='socket'?'./mechanism/':'./tubes/'
 const chart=$('#plot');chart.dataset.study=s.id;plot(s.id,chart)
 const body=$('#body'),refs=$('#refs');body.replaceChildren();refs.replaceChildren()
 for(const [key,title] of Object.entries({method:'Experiment',limitation:'Limits',next:'Next test'})){add(body,'h3',title);add(body,'p',s[key])}
 for(const x of s.sources){const p=add(refs,'p','');add(p,'a',x.title+' ↗').href=x.url;p.append(' '+x.note)}
 const btn=$('article button'),out=$('pre');out.hidden=true;btn.disabled=false;btn.textContent=['Simulation','Geometry'].includes(studies[s.id])?'Run test':'Analyze data'
 btn.onclick=async()=>{
 btn.disabled=true;out.hidden=false;out.textContent='Running…'
 const worker=task=new Worker('runner.js',{type:'module'})
 function finish(text){worker.terminate();if(active===s.id){out.textContent=text;btn.disabled=false}}
 worker.onmessage=e=>finish(JSON.stringify(e.data,(k,v)=>Array.isArray(v)&&v.length>50?{count:v.length,firstThree:v.slice(0,3),note:'Full baseline in Recorded data'}:v,2));worker.onerror=e=>finish('Error: '+e.message);worker.postMessage(s.id)
 }
}
$('#recent').onclick=e=>{
 if(!e.target.closest('a'))return
 $('#q').value='';$('#area').value='';nav()
 setTimeout(()=>$('#study').scrollIntoView(),50)
}
$('#q').oninput=nav;window.onhashchange=show;show()
if(byId.has(location.hash.slice(1)))requestAnimationFrame(()=>{
 $('#study').scrollIntoView()
 const entry=$('nav a[aria-current]')
 if(entry)$('nav').scrollTop=entry.offsetTop-$('nav').offsetTop
})
const from=new URLSearchParams(location.search).get('from')
if(lessons.some(l=>l.id===from))$('#return').href='./#play/'+from

$('#road').onclick=e=>{if(e.target.closest('a'))requestAnimationFrame(()=>{$('#road').open=false;$('#study').scrollIntoView()})}

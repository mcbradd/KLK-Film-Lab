import {mount as mountClock} from './timestamps/device.js'
import {lessons} from './lessons.js'
import {paths} from './paths.js'
import {plot} from './plots.js'
const $=s=>document.querySelector(s)
const studies={spincloth:'Satin spin',fanseek:'Fan key storage',padcontact:'Pad reach',fingertip:'Fingertip volume',griparc:'Gripper motion',pressure:'Cuff pressure',silktorque:'Ribbon twist',foldpair:'Simulation',sleevehair:'Simulation',inertia:'Secondary motion',bindroll:'Twisted hinge',reach:'Hidden wrist',pairshift:'Crossing pairs',strandfit:'Strand rounding',coverage2026:'Thin strands',clipjoin:'Clip boundaries',loomphase:'Woven phase',spinclock:'Fast spins',lidprecision:'Eyelid precision',rafresume:'Resume timing · 09',layerseek:'Swept clearance · 09',hairfollow:'Hair clearance · 09','neck-sanity':'Neck shading · 09',precision:'Fine scrubbing · 09',hairfinal:'Integrated hair · 09',recovery:'Touch recovery · 09',haircap:'Hair repair · 09',hairpose:'Strand coverage · 09',hairmark:'Hair opening · 09',touchqa:'Reset failure · 09',touchfix:'First tap · 09',tapstudy:'Tap isolation · 09',gesture:'Interrupted touch · 09',joinview:'Combined lighting · 09',joinplay:'Orbit and resume · 09',assembly:'Combined cut · 09',neckview:'Neck lighting · 09',neckjoin:'Neck normals · 09',texseam:'Texture repair · 09',throat:'Throat lighting · 09',chinlight:'Jaw normals · 09',headcheck:'Head profiles · 09',chinproof:'Throat check · 09',chinshape:'Lower jaw · 09',chinview:'Chin render · 09',chinfit:'Chin weights · 09',jaw:'Chin drivers · 09',midface:'Mid portrait · 09',skyfix:'Sky anchor · 09',stability:'Star tracks · 09',travel:'Camera push · 09',wavemotion:'Edge motion · 09',waveguard:'Silhouette mask · 09',wavefade:'Rear fade · 09',wavefilm:'Ring capture · 09',waveseat:'Ring overlap · 09',wave:'Shockwave · 09',heartturn:'Lamp clipping · 09',heart:'Rear lighting · 09',surround:'Heart light · 09',island:'Pupil pixels · 09',fringe:'Fringe mask · 09',eyetime:'Glance playback · 09',eyeview:'Orbit map · 09',blinkfit:'Blink depth · 09',iris:'Insert mask · 09',seamblink:'Lid contact · 09',sight:'Fringe · 09',lids:'Pupil cover · 09',glance:'Glance · 09',eyetrack:'Gaze cues · 09',offarm:'Offline fit · 09',guardarm:'GLB export · 09',bakeview:'Browser fit · 09',bakearm:'GLB export · 09',affview:'Browser fit · 09',arcfix:'Viewer geometry · 09',deptharm:'Viewer geometry · 09',finalarm:'Viewer geometry · 09',wearvis:'Viewer geometry · 09',worn:'Viewer geometry · 09',skin09:'Viewer geometry · 09',pose:'Tripo fitting · 09',exposed:'Tripo fitting · 09',bend:'Tripo fitting · 09',start:'Original playback · 09',topology:'Tripo fitting · 09',early:'Original playback · 09',blind:'Projection · 09',reopen:'Tripo fitting · 09',neck:'Tripo fitting · 09',fullprime:'Original playback · 09',glow:'Ring pixels · 09',ignition:'Glove marker · 09',handoff:'Ring handoff · 09',spark:'Effect preparation · 09',later:'First play · 09',feedback:'Presentation · 09',rigfit:'Tripo clearance · 09',mark:'Footprint · 09',slew:'Clock correction · 09',continuity:'Opening frames · 09',grounding:'Contact patch · 09',pull:'Glove contact · 09',shared:'Shared portrait · 09',size:'Detail at scale · 09',response:'Buffered playback · 09',timestamps:'Audio output · 09',sole:'Foot placement · 09',tempo:'Orbit timing · 09',offscreen:'Worker playback · 09',housing:'Socket fit · 09',perspective:'Moving camera · 09',waist:'Ribbon spacing · 09',filaments:'Open ribbons · 09',pivot:'Pivot limits · 09',profile:'Projection · 09',sleeve:'Sliding joint · 09',falloff:'Portrait surface · 09',route09:'Geometry · 09',nape:'Portrait · 09',scenebc:'BC7 in motion · 09',stalls:'First use · 09',delayed:'WebGL · 09',seams09:'Look changes · 09',wrap:'Ribbon trial · 09',half:'Surface detail · 09',midplay:'Play input · 09',resident:'Texture storage · 09',poster:'First play · 09',transfer09:'Tripo + Blender · 09',guides:'Geometry · 09',blocks:'KTX2 + Chrome · 09',arc:'Geometry · 09',clocks:'GPU clocks · 09',preload:'First play · 09',neutral:'Tripo + Blender · 09',gpu09:'GPU timer · 09',taper:'Geometry · 09',sustain:'1080p · 09',prime:'1080p · 09',turn:'Camera analysis · 09',rates:'Browser trace · 09',playback:'Film capture',rig:'Film data',contact:'Simulation',cloth:'Simulation',trails:'Geometry',sync:'Simulation',transport:'Browser trace',orbit:'Film capture',gaze:'Film data',wings:'Film data',strip:'Simulation',texture:'Film data',webp:'Browser trace',cache:'Simulation',ground:'Simulation',grip:'Film data',elbow:'Film data',clock:'Browser trace',tubes:'GPU capture',hair:'Film data',blade:'Film data',wind:'Browser trace · 07',revision:'Film data · 06 vs 07',mount:'Film data · 07',hairfit:'Film data',studio:'MCP retrieval',drag:'Browser trace · 07',contrast:'Browser trace · 07',rim:'Browser trace · 07',edit:'Blender · 07',lens:'Browser trace · 07',clearance:'Film data · 07',delivery:'Browser trace · 07',quathair:'Film data · 07',turnlight:'Browser trace · 07',subhair:'Film data · 07',mute:'Browser trace · 07',combined:'Browser trace · 07',hinge:'Film data · 07',edge:'Browser trace · 07',layers:'Film data · 07',preference:'Browser trace · 07',sweep:'Browser trace · 07',spacing:'Film data · 08',take:'Browser + Blender · 08',retry:'Browser trace · 08',filament:'Blender · 08',fraction:'Browser + Blender · 08',strength:'Blender · 08',refit:'Tripo + Blender · 08',morph:'Three.js · 08',socket:'Film data · 08',modules:'Chrome + Blender · 09',carrier:'Browser trace · 09',prop:'Three.js + Blender · 09',actor:'Film data · 09',decoded:'Blender + glTF · 09',threads:'GPU capture · 09',framing:'Camera + Chrome · 09',seat:'Film data · 09',portrait:'Browser trace · 09',sound09:'Browser trace · 09',support:'Foot planting',padseam:'Pad contact',seamgrid:'Height rounding',satinloop:'Ribbon framing'}
const load=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.json()}
const keys=Object.keys(studies)
async function readCatalog(){
 try{
  const data=await load('catalog.json')
  if(keys.every(id=>data[id]?.title&&data[id]?.sources?.length))return keys.map(id=>({id,...data[id]}))
 }catch{}
 const entries=await Promise.allSettled(keys.map(async id=>({id,...await load(id+'/study.json')})))
 const valid=entries.filter(e=>e.status==='fulfilled').map(e=>e.value)
 if(valid.length!==entries.length)add($('aside'),'p','Some studies could not load. Reload to try again.')
 return valid
}
const [all,comparison]=await Promise.all([readCatalog(),load('framing/compare.json')])
const searchIndex=new Map(all.map(s=>[s.id,(studies[s.id]+' '+JSON.stringify(s)).toLowerCase()]))
const seek=$('#seek'),c=$('canvas'),ctx=c.getContext('2d')
const {rows}=comparison
const data=rows.filter(r=>r[1]===1)
function draw(){
 const w=c.clientWidth,h=c.clientHeight,f=+seek.value
 c.width=w*2;c.height=h*2;ctx.scale(2,2)
 const at=data[Math.round(f*4)]
 const x=i=>28+i*(w-32)/1440,y=v=>h-6-(v-30)*(h-14)/60
 ctx.font='10px monospace'
 for(const v of [40,60,80]){
  ctx.fillStyle='#b1aeae';ctx.fillText(v+'%',0,y(v)+3)
  ctx.fillStyle='#393939';ctx.fillRect(28,y(v),w-28,1)
 }
 for(const [k,color] of [[4,'#ccc8c2'],[5,'#ff7156']]){
  ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.beginPath()
  data.forEach((row,i)=>ctx.lineTo(x(i),y(row[k])));ctx.stroke()
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(f*4),y(at[k]),4,0,2*Math.PI);ctx.fill()
 }
 ctx.fillStyle='#eee';ctx.fillRect(x(f*4),0,1,h)
 $('#frame').textContent='F '+f
 $('#count').innerHTML='Original '+at[4].toFixed(1)+'% &nbsp; <em>Closer '+at[5].toFixed(1)+'%</em>'
}
function point(e){seek.value=(e.clientX-c.getBoundingClientRect().left-28)*360/(c.clientWidth-32);draw()}
seek.oninput=window.onresize=draw
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);point(e)}
c.onpointermove=e=>{if(e.pointerType==='mouse'||c.hasPointerCapture(e.pointerId))point(e)}
draw()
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
 if(!searchIndex.get(s.id).includes($('#q').value.trim().toLowerCase()))return
 const a=add(box,'a','');a.href='#'+s.id;add(a,'small',String(i+1).padStart(2,'0'));add(a,'span',s.title)
 if(s.id===active)a.setAttribute('aria-current','page')
 a.onclick=()=>{if(innerWidth<741||$('#study').getBoundingClientRect().top<0)setTimeout(()=>$('#study').scrollIntoView(),50)}
 })
 $('#status').textContent=box.children.length+' of '+all.length+' studies'
 if(!box.children.length)add(box,'p','No match. Try “orbit” or “contact”.')
}
let active,task,stopClock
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
 const pulse=['wave','waveseat','wavefilm','wavefade','waveguard','wavemotion'].includes(s.id)
 $('#demo').hidden=!pulse&&!['tubes','socket'].includes(s.id)
 $('#demo').href=pulse?'./pulse/':s.id==='socket'?'./mechanism/':'./tubes/'
 $('#demo').textContent=pulse?'Orbit the shockwave in 3D ↗':'Open the measured 3D prototype'
 stopClock?.()
 if(['spincloth','fanseek','padcontact','fingertip','satinloop','seamgrid','padseam','support','griparc','pressure','coverage2026','strandfit','pairshift','reach','bindroll','silktorque','foldpair','sleevehair','inertia'].includes(s.id)){
  $('#demo').hidden=false
  $('#demo').href='./'+s.id+'/'
  $('#demo').textContent=s.id==='spincloth'?'Compare the satin turns in 3D':s.id==='fanseek'?'Scrub the satin fan in 3D':s.id==='padcontact'?'Orbit the curled pads in 3D':s.id==='fingertip'?'Compare the finger paths in 3D':s.id==='satinloop'?'Inspect the satin loop in 3D':s.id==='seamgrid'?'Inspect the moving seam in 3D':s.id==='padseam'?'Compare the pads in 3D':s.id==='support'?'Compare the two rigs in 3D':s.id==='griparc'?'Compare the moving grippers in 3D':s.id==='pressure'?'Compare the moving dents in 3D':s.id==='silktorque'?'Follow the twist in 3D':s.id==='foldpair'?'Send a fold under the hair in 3D':s.id==='sleevehair'?'Compare both hair simulations in 3D':s.id==='inertia'?'Compare hair and cloth in 3D':s.id==='bindroll'?'Compare three hinges in 3D':s.id==='reach'?'Orbit both arms in 3D':s.id==='pairshift'?'Compare crossing pairs':s.id==='strandfit'?'Orbit the strand and inspect the gap':'Compare strands across a blink'
 }
 const probe=$('#device')
 probe.hidden=s.id!=='timestamps'
 if(!probe.hidden)stopClock=mountClock(probe)
 const joint=$('#joint')
 joint.hidden=s.id!=='sleeve'
 joint.replaceChildren()
 if(!joint.hidden)import('./sleeve/view.js').then(({mount})=>{if(active==='sleeve')mount(joint)})
 const chart=$('#plot');chart.dataset.study=s.id;plot(s.id,chart)
 const body=$('#body'),refs=$('#refs');body.replaceChildren();refs.replaceChildren()
 for(const [key,title] of Object.entries({method:'Experiment',limitation:'Limits',next:'Next test'})){add(body,'h3',title);add(body,'p',s[key])}
 for(const x of s.sources){const p=add(refs,'p','');add(p,'a',x.title+' ↗').href=x.url;p.append(' '+x.note)}
 const btn=$('article button'),out=$('pre');out.hidden=true;btn.disabled=false;btn.textContent=['Ribbon framing','Height rounding','Pad contact','Foot planting','Gripper motion','Cuff pressure','Simulation','Geometry','Secondary motion'].includes(studies[s.id])?'Run test':'Analyze data'
 btn.onclick=async()=>{
 btn.disabled=true;out.hidden=false;out.textContent='Running…'
 const worker=task=new Worker('runner.js',{type:'module'})
 function finish(text){worker.terminate();if(active===s.id){out.textContent=text;btn.disabled=false}}
 worker.onmessage=e=>finish(JSON.stringify(e.data,(k,v)=>Array.isArray(v)&&v.length>50?{count:v.length,firstThree:v.slice(0,3),note:'Full baseline in Recorded data'}:v,2));worker.onerror=e=>finish('Error: '+e.message);worker.postMessage(s.id)
 }
}
$('#cameraLink').onclick=$('#recent').onclick=e=>{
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

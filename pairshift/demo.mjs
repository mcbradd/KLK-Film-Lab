import {pose,scan,reference,compare} from './fold.mjs'
const $=id=>document.getElementById(id)
const xy=([x,y,z])=>[390+86*x,210-42*y-75*z]
const path=(points,attrs)=>'<polyline points="'+points.map(p=>p.join(',')).join(' ')+'" '+attrs+'/>'
const patch=(points,attrs)=>'<polygon points="'+points.map(p=>p.join(',')).join(' ')+'" '+attrs+'/>'
const text=(x,y,id)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="36" font-weight="650" fill="#faf5eb">'+id+'</text>'
const swatches={Kept:'#75e6d2',New:'#ffae78',Cleared:'#c5cfe5'}
const names={start:'Reference',swap:'Swap crossings',rigid:'Move together',lift:'Raise the right flap'}
const hints={
  start:'P and Q cross the sheet. R sits above it. Choose Swap to see what a count misses.',
  swap:'Q rises as R descends. Try pose 20 to catch both crossing at once.',
  rigid:'Turn and lift the entire mesh together. Both crossings move on screen and keep their IDs.',
  lift:'Keep R above the sheet as Q rises. The crossing on the left stays in place.'
}
function paint(svg,mesh,pairs,state){
  const uid=svg.id
  let s='<defs>'
  for(const [id,top,bottom] of [['slate','#628ab4','#284565'],['blue','#395d86','#182e4d'],['copper','#ffce98','#bc603d'],['edge','#fdf2d0','#e9875a']]){
    s+='<linearGradient id="'+uid+id+'" x1="0" x2=".2" y1="0" y2="1"><stop stop-color="'+top+'"/><stop offset="1" stop-color="'+bottom+'"/></linearGradient>'
  }
  s+='</defs>'
  const color=id=>'url(#'+uid+id+')'
  const faces=mesh.faces.map(([id,...v])=>({id,p:v.map(k=>xy(mesh.points[k]))}))
  const sheet=faces.slice(0,3)
  // Draw the portion below the sheet as a translucent extension. Here
  // every flap has two raised corners and at most one crossing.
  for(const {id,p} of faces.slice(3)){
    const pair=Object.keys(pairs).find(key=>key.endsWith(id))
    if(pair)s+=patch([p[2],...pairs[pair].map(xy)],'fill="#d68656" stroke="#ffcca5" stroke-width="2"')
  }
  for(const {id,p} of sheet){
    s+=patch(p,'fill="'+color(id==='B'?'blue':'slate')+'" fill-opacity=".77" stroke="#95afcf" stroke-width="2"')
  }
  for(const {id,p} of faces.slice(3)){
    const pair=Object.keys(pairs).find(key=>key.endsWith(id))
    const cut=pair?pairs[pair].map(xy).sort((a,b)=>b[0]-a[0]):[p[2]]
    const tip=cut.length===2?cut[0].map((v,i)=>(v+cut[1][i])*.5):cut[0]
    s+=patch([p[0],p[1],...cut],'fill="'+color('copper')+'" stroke="#ffcb9d" stroke-width="2"')
    s+=patch([p[0],[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2],tip,cut.at(-1)],'fill="'+color('edge')+'" opacity=".57"')
    s+=text((p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2-21,id)
  }
  for(const [index,{id,p}] of sheet.entries()){
    const [x,y]=p.map((point,k)=>point.map(v=>v*[.25,.5,.25][k])).reduce((a,b)=>[a[0]+b[0],a[1]+b[1]])
    const dx=(index===1?-1:index-1)*64
    s+=path([[x+dx,y+15],[x+dx,338],[x,351]],'fill="none" stroke="#b3c9df" stroke-width="2"')
    s+='<circle cx="'+(x+dx)+'" cy="'+(y+15)+'" r="4" fill="#f8f6f2"/>'
    s+=text(x,388,id)
  }
  for(const [kind,ids] of [['Kept',state.kept],['New',state.added],['Cleared',state.cleared]]){
    for(const id of ids){
      const segment=(pairs[id]||reference[id]).map(xy)
      const dashed=kind==='Cleared'?'stroke-dasharray="7 14"':''
      s+='<g data-pair="'+id+'" data-state="'+kind+'" fill="none" stroke-linecap="round">'
      s+=path(segment,'stroke="#0c111e" stroke-width="16" '+dashed)
      s+=path(segment,'stroke="'+swatches[kind]+'" stroke-width="9" '+dashed)+'</g>'
    }
  }
  svg.innerHTML=s
}
const slider=$('step')
let mode='swap'
function draw(){
  const step=Number(slider.value),active=step?mode:'start'
  const mesh=pose(step,mode),pairs=scan(mesh),state=compare(pairs)
  paint($('scene'),mesh,pairs,state)
  $('view').textContent=names[active]
  $('number').value=step+' / 40'
  $('hint').textContent=hints[active]
  for(const id in names)$(id).setAttribute('aria-pressed',id===active)
  const description=[]
  for(const id of ['A–P','B–Q','C–R']){
    const value=state.kept.includes(id)?'Kept':state.added.includes(id)?'New':state.cleared.includes(id)?'Cleared':'Clear'
    const cell=$(id.at(-1))
    cell.textContent=cell.dataset.state=value
    description.push(id+' '+value.toLowerCase())
  }
  $('scene').setAttribute('aria-label',description.join(', '))
  const {total,added,cleared}=state
  const detail=added.length?(cleared.length?'1 new, 1 cleared':'1 new'):cleared.length?'1 cleared':'same pairs'
  $('summary').textContent=total+(total===1?' crossing':' crossings')+' · '+detail
}
for(const id in names)$(id).onclick=()=>{
  mode=id==='start'?'swap':id
  slider.value=id==='start'?0:40
  draw()
}
slider.oninput=draw
paint($('base'),pose(0),reference,compare(reference))
draw()

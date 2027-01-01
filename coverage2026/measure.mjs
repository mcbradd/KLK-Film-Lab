import {W,H,count,pupil,createRaster} from './raster.mjs'
const modes=['center','msaa','filtered']
const views=[-55,0,55]
const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const eq=(a,b)=>a.every((x,i)=>x===b[i])
export function errors(mask,ref,previous,previousRef,frame){
  let spatial=0,temporal=0,pupilError=0,peak=0,net=0
  for(let i=0;i<mask.length;i++){
    const e=mask[i]-ref[i],abs=Math.abs(e)
    spatial+=abs
    peak=Math.max(abs,peak)
    if(pupil(i%W+.5,Math.floor(i/W)+.5,frame)){pupilError+=abs;net+=e}
    if(previous)temporal+=Math.abs(e-(previous[i]-previousRef[i]))
  }
  return [spatial,temporal,pupilError,Math.abs(net),peak]
}

async function timing({gl,draw,setup}){
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)return null
  const batches=[],draws=64
  setup(11,0)
  for(const mode of modes)for(let i=0;i<8;i++)draw(mode)
  await next()
  gl.getParameter(ext.GPU_DISJOINT_EXT)
  for(let k=0;k<12;k++)for(let i=0;i<3;i++){
    const j=(k+i)%3, query=gl.createQuery()
    gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    for(let b=0;b<draws;b++)draw(modes[j])
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    batches.push([query,j])
  }
  gl.flush()
  for(let retries=0;retries<120;retries++){
    await next()
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))return null
    if(batches.every(([q])=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))){
      const ns=[[],[],[]]
      for(const [q,j] of batches){
        ns[j].push(gl.getQueryParameter(q,gl.QUERY_RESULT))
        gl.deleteQuery(q)
      }
      return {draws,ns}
    }
  }
  return null
}
export async function measure(){
  const rig=createRaster(), {gl,setup,read}=rig
  if(!rig.multi)throw Error('Four samples required for the measurement')
  const trace=[],checks=[0,0,0,0],hidden=[0,0,0,0]
  const all=[...modes,'reference']
  for(const angle of views){
    const poses=[]
    for(let frame=0;frame<count;frame++){
      setup(frame,angle)
      const curr=all.map(mode=>read(mode))
      const prev=poses.at(-1)
      const rows=modes.map((_,j)=>errors(curr[j],curr[3],prev?.[j],prev?.[3],frame))
      const pupilSamples=curr[3].reduce((n,value,i)=>n+(pupil(i%W+.5,Math.floor(i/W)+.5,frame)?1:0),0)
      trace.push([angle,frame,pupilSamples,...rows])
      poses.push(curr)
      if(frame%8===0)await next()
    }
    for(let f=count-1;f>=0;f--){
      setup(f,angle)
      all.forEach((mode,j)=>{
        if(!eq(read(mode),poses[f][j]))throw Error('Reverse mismatch '+angle+' / '+f+' / '+mode)
        checks[j]++
      })
      if(f%8===0)await next()
    }
    setup(10,angle)
    all.forEach((mode,j)=>{
      if(read(mode,true).some(x=>x!==0))throw Error('Behind panel')
      hidden[j]++
    })
  }
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const renderer=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  const gpu=await timing(rig)
  return {renderer,modes,checks,hidden,trace,gpu}
}

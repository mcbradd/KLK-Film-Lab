;(()=>{const trial={
  mode:MODE, primes:[2,66,156,300], samples:[], startup:[], phase:'startup', timing:false,
  queue:[], disjoint:false, readyMS:0
}
window.trial=trial
const wall=()=>performance.now()
const next=()=>new Promise(requestAnimationFrame)
let gl, ext
function inspectRender(frame){
  const timing=trial.timing
  const q=timing&&ext?gl.createQuery():null
  const before=rn.info.programs.length
  const start=wall()
  if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
  rn.render(dx,Rt)
  if(q)gl.endQuery(ext.TIME_ELAPSED_EXT)
  const end=wall()
  const item={frame,phase:trial.phase,submitMS:end-start,programs:rn.info.programs.length,
    newPrograms:rn.info.programs.length-before,textures:rn.info.memory.textures,
    geometries:rn.info.memory.geometries,draws:rn.info.render.calls}
  if(q)trial.queue.push([q,item])
  if(timing)trial.samples.push(item)
  else if(trial.phase==='startup')trial.startup.push(item)
}
async function waitGPU(){
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  gl.flush()
  const start=wall()
  for(;;){
    const result=gl.clientWaitSync(sync,0,0)
    if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED)break
    if(result===gl.WAIT_FAILED||wall()-start>20000)throw Error('Fence failed')
    await next()
  }
  gl.deleteSync(sync)
  return wall()-start
}
async function warm(){
  gl=rn.getContext()
  ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  trial.timer=!!ext
  trial.parallel=!!gl.getExtension('KHR_parallel_shader_compile')
  trial.startMS=wall()
  if(trial.mode==='baseline')return
  for(const f of trial.primes){
    O.frame=f
    const started=wall()
    Rc(true)
    if(trial.mode==='compile')await rn.compileAsync(dx,Rt)
    if(trial.mode==='draw')inspectRender(f)
    trial.startup.push({frame:f,phase:trial.mode,totalMS:wall()-started,
      programs:rn.info.programs.length,textures:rn.info.memory.textures})
  }
  if(trial.mode==='draw')trial.fenceMS=await waitGPU()
  trial.warmMS=wall()-trial.startMS
}
window.addEventListener('klk-ready',()=>{
  trial.readyMS=wall()
  trial.readyPrograms=rn.info.programs.length
  trial.readyTextures=rn.info.memory.textures
},{once:true})
function startTrial(name){
  trial.phase=name
  trial.timing=true
  trial.previous=null
  if(ext)gl.getParameter(ext.GPU_DISJOINT_EXT)
}
function markTrial(time){
  if(!trial.timing)return
  const item=trial.samples.at(-1)
  if(!item||item.phase!==trial.phase||item.callbackMS!==undefined)return
  item.callbackMS=time
  item.gapMS=trial.previous===null?null:time-trial.previous
  trial.previous=time
}
async function endTrial(){
  trial.timing=false
  trial.phase='idle'
  const start=wall()
  while(trial.queue.some(([q])=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))){
    if(wall()-start>20000)throw Error('GPU timing timeout')
    await next()
  }
  if(ext&&gl.getParameter(ext.GPU_DISJOINT_EXT))trial.disjoint=true
  for(const [q,item] of trial.queue){
    if(!trial.disjoint)item.gpuMS=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
    gl.deleteQuery(q)
  }
  trial.queue=[]
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
}
window.startTrial=startTrial
window.endTrial=endTrial

window.inspectRender=inspectRender;window.warm=warm;window.markTrial=markTrial})();

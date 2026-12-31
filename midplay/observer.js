;(()=>{
  const mode=MODE
  const primeFrames=[2,66,156,300]
  const stats={mode,primeFrames,started:0,finished:0,steps:[],renders:[],keys:[],readyMS:0}
  window.posterTrial=stats
  let cover=null, stopped=false, scheduled=0, firstFrame=false, active=false
  const now=()=>performance.now()
  const frame=()=>new Promise(requestAnimationFrame)
  let gl
  function release(reason){
    if(stopped)return
    stopped=true
    if(scheduled)cancelIdleCallback(scheduled)
    if(cover){
      cover.remove()
      cover=null
    }
    stats.reason=reason
    stats.finished=now()
  }
  function interrupt(reason){
    if(mode==='baseline'||stopped||!stats.readyMS)return
    if(cover&&active){
      // Restore synchronously before revealing the canvas, never between draws.
      Rc(O.frame)
      active=false
    }
    release(reason)
  }
  function interruptInput(event){
    if(stopped||mode==='baseline')return
    stats.keys.push({type:event.type,trusted:event.isTrusted,key:event.key||'',time:now(),issued:event.timeStamp,frame:O.frame})
    interrupt(event.type)
  }
  function beforePlay(){
    if(mode==='baseline')return
    interrupt('play')
    firstFrame=true
    stats.playMS=now()
    stats.playFrame=O.frame
  }
  function resetClock(timestamp){
    if(firstFrame&&O.playing){
      si=timestamp
      firstFrame=false
      stats.firstClock=timestamp
    }
  }
  function record(frame,submitMS){
    if(active)return
    stats.renders.push({frame,submitMS,now:now(),playing:O.playing,poster:O.poster,
      programs:rn.info.programs.length,textures:rn.info.memory.textures})
  }
  function waitIdle(){
    return new Promise(resolve=>{
      scheduled=requestIdleCallback(deadline=>{
        scheduled=0
        resolve(deadline.timeRemaining())
      },{timeout:250})
    })
  }
  async function waitFence(){
    const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    gl.flush()
    const start=now()
    try{
      while(!stopped){
        const r=gl.clientWaitSync(sync,0,0)
        if(r===gl.ALREADY_SIGNALED||r===gl.CONDITION_SATISFIED)break
        if(r===gl.WAIT_FAILED||now()-start>20000)throw Error('Fence failed')
        await frame()
      }
    }finally{gl.deleteSync(sync)}
  }
  async function warm(){
    // The original poster has already been submitted. Let a paint happen before
    // starting any warmup work.
    await frame()
    if(stopped||!O.poster||O.playing)return
    for(const f of primeFrames){
      const idle=await waitIdle()
      if(stopped||!O.poster||O.playing)return
      const start=now()
      active=true
      Rc(f)
      const submit=now()-start
      const item={frame:f,startMS:start,submitMS:submit,idleMS:idle,
        programs:rn.info.programs.length,textures:rn.info.memory.textures}
      stats.steps.push(item)
      await waitFence()
      if(stopped)return
      item.doneMS=now()
      await frame()
      if(stopped)return
    }
    Rc(O.frame)
    active=false
    release('complete')
  }
  function ready(){
    stats.readyMS=now()
    stats.readyFrame=O.frame
    if(mode==='baseline')return
    gl=rn.getContext()
    const box=zt.getBoundingClientRect()
    cover=document.createElement('canvas')
    cover.width=zt.width
    cover.height=zt.height
    cover.setAttribute('aria-hidden','true')
    Object.assign(cover.style,{position:'absolute',pointerEvents:'none',zIndex:'0',
      left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'})
    cover.getContext('2d',{alpha:false}).drawImage(zt,0,0)
    zt.after(cover)
    stats.started=now()
    for(const type of ['keydown','pointerdown','wheel','input','resize','visibilitychange'])
      window.addEventListener(type,interruptInput,{capture:true,passive:true})
    warm().catch(err=>{interrupt('error');stats.error=String(err)})
  }
  window.addEventListener('klk-ready',ready,{once:true})
  function render(f,prime){
    const start=now()
    if(prime===2&&!stats.signal){
      stats.signal=now()
      console.debug('midplay-09-first-draw')
      stats.drawStart=now()
      rn.render(dx,Rt)
      stats.drawEnd=now()
    }else rn.render(dx,Rt)
    if(prime===undefined)record(f,now()-start)
  }
  function compose(){
    if(!active&&O.poster&&!O.playing&&O.frame===0)return
    interrupt('compose')
  }
  window.posterHooks={compose,beforePlay,resetClock,render}
})();

import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const source=fs.readFileSync(new URL('./observer.js',import.meta.url),'utf8').replace('MODE','"idle"')
for(const stop of [0,1,2,3,4,null]){
  const listeners={},raf=[],idle=new Map(),draws=[]
  let now=1,cover,seq=0
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:1,CONDITION_SATISFIED:2,WAIT_FAILED:3,
    fenceSync:()=>({}),flush(){},clientWaitSync:()=>1,deleteSync(){}}
  const context={performance:{now:()=>now++},O:{frame:0,playing:false,poster:true},si:5,
    addEventListener:(key,cb)=>listeners[key]=cb,requestAnimationFrame:cb=>raf.push(cb),
    requestIdleCallback:cb=>{idle.set(++seq,cb);return seq},cancelIdleCallback:id=>idle.delete(id),
    document:{createElement:()=>({style:{},setAttribute(){},getContext:()=>({drawImage(){}}),remove(){cover=null}})},
    zt:{width:1920,height:1080,getBoundingClientRect:()=>({width:1920,height:1080,left:0,top:0}),after:x=>cover=x},
    rn:{getContext:()=>gl,info:{programs:[],memory:{textures:0}}},Rc:f=>draws.push(f)}
  context.window=context
  vm.runInNewContext(source,context)
  context.posterHooks.compose()
  listeners['klk-ready']()
  assert.ok(cover)
  const pulse=async()=>{
    raf.splice(0).forEach(cb=>cb(now++))
    await Promise.resolve()
    const pending=[...idle.values()]
    idle.clear()
    pending.forEach(cb=>cb({timeRemaining:()=>8}))
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  }
  if(stop!==null){
    while(context.posterTrial.steps.length<stop)await pulse()
    listeners.keydown({key:' ',type:'keydown',timeStamp:now})
    context.posterHooks.beforePlay()
    context.O.playing=true
    context.O.poster=false
    context.posterHooks.resetClock(42)
    assert.equal(context.si,42)
    assert.equal(context.posterTrial.playFrame,0)
    assert.equal(context.posterTrial.reason,'keydown')
  }
  for(let i=0;i<10;i++)await pulse()
  assert.equal(cover,null)
  assert.equal(context.posterTrial.steps.length,stop??4)
  assert.equal(context.O.frame,0)
  if(stop!==0)assert.equal(draws.at(-1),0)
  if(stop===null)assert.equal(context.posterTrial.reason,'complete')
  console.log('State sequence passed',stop)
}

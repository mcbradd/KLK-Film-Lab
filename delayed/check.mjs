import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const script=fs.readFileSync(new URL('./diagnostics.js',import.meta.url),'utf8')
for(const supported of [true,false])for(const failed of [true,false]){
  const callbacks=[]
  let ready=false,checks=0,cleanups=0
  const ctx={performance:{now:()=>42},requestAnimationFrame:cb=>callbacks.push(cb)}
  ctx.window=ctx
  vm.runInNewContext(script,ctx)
  const gl={LINK_STATUS:1,COMPILE_STATUS:2,getExtension:()=>supported?{COMPLETION_STATUS_KHR:3}:null,
    getProgramParameter(p,key){if(key===3)return ready;checks++;return !failed},
    getShaderParameter(){checks++;return !failed},
    getProgramInfoLog:()=>'test link',getShaderInfoLog:()=>'test shader'}
  ctx.deferred.verify(gl,{}, {}, {},{id:1},()=>cleanups++)
  if(supported){
    callbacks.shift()()
    assert.equal(checks,0)
    assert.equal(cleanups,0)
    ready=true
    callbacks.shift()()
  }
  assert.equal(checks,3)
  assert.equal(cleanups,1)
  assert.equal(ctx.deferred.failures.length,failed?1:0)
  assert.equal(ctx.deferred.pending.size,0)
  console.log('Test passed',supported,failed)
}

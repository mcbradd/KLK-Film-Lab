import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const code=fs.readFileSync(new URL('./observe.js',import.meta.url),'utf8')
for(const mode of ['control','observe','compile','texture','both']){
  let now=1
  const handlers={}
  const gl=new Proxy({},{
    get(o,k){return o[k]||((...args)=>{now+=k==='texSubImage2D'?9:1;return k})}
  })
  const tex={isTexture:true}
  const mesh={isMesh:true,name:'mesh',geometry:{attributes:{position:{count:3}}},
    material:{map:tex},matrixWorld:{elements:[1]}}
  const ctx={performance:{now:()=>now},addEventListener:(e,fn)=>handlers[e]=fn,
    requestIdleCallback:fn=>fn(),dx:{traverseVisible:fn=>fn(mesh)},
    Rt:{matrixWorld:{elements:[1]},projectionMatrix:{elements:[1]}},
    rn:{getContext:()=>gl,info:{programs:[],memory:{textures:0,geometries:0}},
        initTexture:()=>gl.texSubImage2D(0,0,0,0,0,0,{width:4,height:4}),
        compileAsync:async()=>gl.compileShader({}),
        render(){assert.equal(gl.createProgram(),'createProgram');gl.linkProgram();gl.drawElements()}},
    Rc:(f,prepare)=>ctx.busyHooks.render(f,prepare)}
  ctx.window=ctx
  vm.runInNewContext(code.replaceAll('MODE',JSON.stringify(mode)),ctx)
  ctx.busyHooks.attach()
  handlers['klk-ready']()
  const trace=await ctx.busyHooks.run()
  const renders=trace.spans.filter(s=>s.phase==='render')
  assert.equal(renders.length,9)
  assert.equal(renders[0].wallMS,3)
  if(mode!=='control'){
    assert.equal(renders[0].groups.shader,2)
    assert.equal(renders[0].groups.draw,1)
    assert.equal(renders[0].otherMS,0)
  }
  if(['texture','both'].includes(mode))assert.equal(trace.spans.find(s=>s.phase==='texture').groups.upload,9)
  if(['compile','both'].includes(mode))assert.equal(trace.spans.find(s=>s.phase==='compile').groups.shader,1)
  console.log(mode,'observer accounting passed')
}

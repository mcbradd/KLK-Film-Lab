;(()=>{
  const methods={
    shader:['createShader','shaderSource','compileShader','createProgram','attachShader','linkProgram'],
    status:['getProgramParameter','getShaderParameter','getShaderInfoLog','getProgramInfoLog','getActiveUniform','getActiveAttrib','getUniformLocation','getAttribLocation'],
    allocate:['createTexture','texStorage2D','texStorage3D','texImage2D','texImage3D','createFramebuffer','framebufferTexture2D','renderbufferStorage'],
    upload:['texSubImage2D','texSubImage3D','compressedTexImage2D','compressedTexSubImage2D','generateMipmap'],
    buffers:['createBuffer','bufferData','bufferSubData','createVertexArray','vertexAttribPointer','vertexAttribIPointer'],
    draw:['useProgram','drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','clear','flush']
  }
  const trace={mode:MODE,spans:[],profiled:MODE!=='control',readyMS:0,events:[]}
  const now=()=>performance.now()
  let current=null
  const bytes=value=>value?.byteLength||0
  function instrument(gl){
    for(const [group,names] of Object.entries(methods))for(const name of names){
      const fn=gl[name]
      if(typeof fn!=='function')throw Error('Unavailable '+name)
      gl[name]=function(...args){
        if(!current)return Reflect.apply(fn,this,args)
        const start=now()
        const result=Reflect.apply(fn,this,args)
        const ms=now()-start
        let type=group
        // An image passed directly to texImage is an upload, not empty storage.
        if(name.startsWith('texImage')&&args.at(-1)!=null)type='upload'
        const data=current.calls[name]??={group:type,count:0,totalMS:0,maxMS:0,bytes:0,pixels:0}
        data.count++
        data.totalMS+=ms
        data.maxMS=Math.max(data.maxMS,ms)
        if(name==='bufferData'||name==='bufferSubData')data.bytes+=bytes(args[name==='bufferData'?1:2])
        if(type==='upload'){
          const source=args.at(-1)
          data.pixels+=(source?.width||0)*(source?.height||0)
          data.bytes+=bytes(source)
        }
        if(ms>=1)current.slow.push([name,start,ms])
        return result
      }
    }
  }
  function begin(phase,frame){
    if(current)throw Error('Nested measurement')
    current={phase,frame,calls:{},slow:[],startMS:now(),
      before:[rn.info.programs.length,rn.info.memory.textures,rn.info.memory.geometries]}
  }
  function end(){
    const s=current
    current=null
    s.endMS=now()
    s.wallMS=s.endMS-s.startMS
    s.after=[rn.info.programs.length,rn.info.memory.textures,rn.info.memory.geometries]
    s.groups={}
    for(const c of Object.values(s.calls))s.groups[c.group]=(s.groups[c.group]||0)+c.totalMS
    s.accountedMS=Object.values(s.groups).reduce((a,b)=>a+b,0)
    s.otherMS=s.wallMS-s.accountedMS
    trace.spans.push(s)
  }
  function signature(){
    const mesh=[]
    dx.traverseVisible(o=>{
      if(o.isMesh)mesh.push([o.name,o.geometry.attributes.position.count,o.matrixWorld.elements])
    })
    return JSON.stringify([Rt.matrixWorld.elements,Rt.projectionMatrix.elements,mesh])
  }
  function render(f,prepare){
    if(prepare)return
    const sceneSignature=signature()
    begin('render',f)
    current.scene=sceneSignature
    rn.render(dx,Rt)
    end()
  }
  function textures(){
    const found=new Set()
    dx.traverseVisible(o=>{
      if(!o.material)return
      for(const mat of [].concat(o.material)){
        for(const v of Object.values(mat))if(v?.isTexture)found.add(v)
        for(const u of Object.values(mat.uniforms||{}))if(u.value?.isTexture)found.add(u.value)
      }
    })
    return [...found]
  }
  const idle=()=>new Promise(resolve=>requestIdleCallback(resolve,{timeout:250}))
  async function run(){
    if(!trace.readyMS)throw Error('Viewer not ready')
    for(const f of [2,66,156,300]){
      await idle()
      Rc(f,true)
      if(trace.mode==='compile'||trace.mode==='both'){
        begin('compile',f)
        const done=rn.compileAsync(dx,Rt)
        end()
        await done
      }
      if(trace.mode==='texture'||trace.mode==='both'){
        for(const tex of textures()){
          await idle()
          begin('texture',f)
          rn.initTexture(tex)
          end()
        }
      }
      // The first and repeated draws use the original renderer, camera and materials.
      Rc(f,false)
      Rc(f,false)
    }
    Rc(0,false)
    return trace
  }
  function attach(){
    if(trace.profiled)instrument(rn.getContext())
  }
  window.addEventListener('klk-ready',()=>{trace.readyMS=now()},{once:true})
  window.busyHooks={attach,render,run,trace}
})();

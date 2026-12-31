;(()=>{
  const pending=new Set()
  const records=[]
  const failures=[]
  function verify(gl,program,vertex,fragment,owner,cleanup){
    const ext=gl.getExtension('KHR_parallel_shader_compile')
    const start=performance.now()
    const entry={program:owner.id,name:owner.name,type:owner.type,queued:start,polls:0,
      delayed:!!ext}
    records.push(entry)
    pending.add(entry)
    const poll=()=>{
      try{
        entry.polls++
        if(ext&&!gl.getProgramParameter(program,ext.COMPLETION_STATUS_KHR)){
          if(performance.now()-start>20000)throw Error('Shader completion timeout')
          requestAnimationFrame(poll)
          return
        }
        entry.completed=performance.now()
        entry.linked=gl.getProgramParameter(program,gl.LINK_STATUS)
        entry.vertex=gl.getShaderParameter(vertex,gl.COMPILE_STATUS)
        entry.fragment=gl.getShaderParameter(fragment,gl.COMPILE_STATUS)
        if(!entry.linked||!entry.vertex||!entry.fragment){
          failures.push({program:owner.id,name:owner.name,
            linkLog:gl.getProgramInfoLog(program),vertexLog:gl.getShaderInfoLog(vertex),
            fragmentLog:gl.getShaderInfoLog(fragment)})
        }
        // Run Three's original logging, callback, diagnostic record and cleanup.
        cleanup()
        entry.checked=performance.now()
        pending.delete(entry)
      }catch(e){
        failures.push({program:owner.id,error:String(e)})
        pending.delete(entry)
      }
    }
    if(ext)requestAnimationFrame(poll)
    else poll()
  }
  window.deferred={verify,records,failures,pending}
})();

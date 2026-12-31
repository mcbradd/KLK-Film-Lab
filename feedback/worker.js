;(()=>{
  const epoch=()=>performance.timeOrigin+performance.now()
  const raf=()=>new Promise(requestAnimationFrame)
  let renderer,film,canvas,scene,camera,sequence=0,starting=false
  let pose,stopped=false
  const primeFrames=[2,66,156,300]
  function draw(state,id,phase){
    const frame=state.frame
    const start=epoch()
    const sample=film.sample(frame,state)
    const target=sample.target
    if(state.yaw||state.pitch||state.zoom!==1){
      const offset=camera.position.clone().sub(target)
      const radius=offset.length()
      if(radius>1e-6){
        const y=new Rp.Vector3(0,1,0)
        const delta=new Rp.Quaternion().setFromAxisAngle(y,state.yaw*Math.PI/180)
        offset.applyQuaternion(delta)
        const elevation=Math.asin(Rp.MathUtils.clamp(offset.y/radius,-1,1))
        const pitch=Rp.MathUtils.clamp(elevation+state.pitch*Math.PI/180,-Math.PI*.49,Math.PI*.49)
        const axis=new Rp.Vector3().crossVectors(y,offset).normalize()
        if(axis.lengthSq()>.1&&state.pitch){
          const change=new Rp.Quaternion().setFromAxisAngle(axis,elevation-pitch)
          offset.applyQuaternion(change)
          delta.premultiply(change)
        }
        camera.position.copy(target).add(offset.multiplyScalar(1/state.zoom))
        camera.quaternion.premultiply(delta).normalize()
      }
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    film.afterCamera(frame,{...state,camera,anchors:sample.anchors,target})
    if(phase==='prime'&&frame===66)postMessage({type:'signal'})
    const drawStart=epoch()
    renderer.render(scene,camera)
    const drawEnd=epoch()
    const out={type:'draw',id,frame,phase,start,drawStart,drawEnd,
      programs:renderer.info.programs.length,textures:renderer.info.memory.textures,
      triangles:renderer.info.render.triangles,info:sample.info}
    postMessage(out)
  }
  async function prime(){
    for(const frame of primeFrames){
      await raf()
      if(stopped)return
      draw({...pose,frame},0,'prime')
      await raf()
      if(stopped)return
    }
    draw(pose,0,'restore')
    postMessage({type:'restored'})
  }
  async function init(data){
    canvas=data.canvas
    pose=data.pose
    renderer=new Rp.WebGLRenderer({canvas,antialias:true,alpha:false,
      preserveDrawingBuffer:false,powerPreference:'high-performance'})
    renderer.setPixelRatio(1)
    renderer.setSize(data.width,data.height,false)
    scene=new Rp.Scene()
    camera=new Rp.PerspectiveCamera(28,data.width/data.height,.02,80)
    canvas.addEventListener('webglcontextlost',()=>postMessage({type:'error',message:'Context lost'}))
    film=await K_({THREE:Rp,renderer,scene,camera,assets:data.assets})
    draw(pose,0,'poster')
    const bitmap=await createImageBitmap(canvas)
    const preview=[bitmap]
    for(let frame=1;frame<=(MODE==='delay'?0:12);frame++){
      draw({...pose,frame},0,'preview')
      preview.push(await createImageBitmap(canvas))
    }
    if(MODE==='delay'){
      await prime()
      postMessage({type:'ready',preview:[bitmap],clock:epoch()},[bitmap])
    }else{
      postMessage({type:'ready',preview,clock:epoch()},preview)
      if(MODE==='reference')postMessage({type:'signal'})
      else await prime()
    }
  }
  self.onmessage=async event=>{
    try{
      const data=event.data
      if(data.type==='init')return await init(data)
      if(data.type==='stop'){stopped=true;return}
      if(data.type==='draw'){
        stopped=true
        if(data.id<=sequence)return
        sequence=data.id
        if(data.width!==canvas.width||data.height!==canvas.height){
          renderer.setSize(data.width,data.height,false)
          camera.aspect=data.width/data.height
        }
        draw(data.pose,data.id,data.phase)
      }
    }catch(e){postMessage({type:'error',message:String(e),stack:e.stack})}
  }
})();

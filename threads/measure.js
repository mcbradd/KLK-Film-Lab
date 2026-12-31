async()=>{
 const gl=[...document.querySelectorAll('canvas')].map(c=>c.getContext('webgl2')).find(Boolean)
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
 if(!ext||w!==1280||h!==720)throw Error([ext,w,h])
 const step=()=>new Promise(requestAnimationFrame)
 const sample=(f,mode,yaw=0)=>{
  globalThis.cullThreads=!!mode
  return klk.sample(f,{yaw,pitch:15,fit:true,effects:true}).render.triangles
 }
 const frames=[],pixels=[],runs=[]
 for(let f=0;f<=360;f++){
  const before=sample(f,0),after=sample(f,1)
  frames.push([f,laneMask,before,after])
  if(f%20===0)await step()
 }
 const groups=new Map()
 for(const [f,m] of frames)if(!groups.has(m))groups.set(m,f)
 const read=()=>{const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
 for(const f of [...groups.values(),42.5,128.25,230.5,277.75])for(const yaw of [0,90,180,270]){
  sample(f,0,yaw)
  const a=read()
  sample(f,1,yaw)
  const b=read()
  sample(f,0,yaw)
  const c=read()
  let delta=0,peak=0,repeat=0,noise=0
  for(let i=0;i<a.length;i+=4){
   const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
   const r=Math.max(Math.abs(a[i]-c[i]),Math.abs(a[i+1]-c[i+1]),Math.abs(a[i+2]-c[i+2]))
   repeat+=+(r>0);noise=Math.max(noise,r)
   delta+=+(d>0);peak=Math.max(peak,d)
  }
  pixels.push([f,yaw,laneMask,delta,peak,repeat,noise])
  await step()
 }
 gl.getParameter(ext.GPU_DISJOINT_EXT)
 for(const mode of [0,1,1,0,1,0,0,1]){
  const queries=[]
  for(let i=-12;i<181;i++){
   await step()
   const f=i<0?40+i:2*i
   const q=gl.createQuery()
   gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
   sample(f,mode,f)
   gl.endQuery(ext.TIME_ELAPSED_EXT)
   queries.push([q,f,laneMask])
  }
  const timeout=performance.now()+12000
  while(!queries.every(([q])=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))){
   if(performance.now()>timeout) throw Error('GPU timeout')
   await step()
  }
  if(gl.getParameter(ext.GPU_DISJOINT_EXT)||gl.getError())throw Error('GPU disjoint or WebGL error')
  runs.push({mode,samples:queries.slice(12).map(([q,f,m])=>[f,m,gl.getQueryParameter(q,gl.QUERY_RESULT)])})
  queries.forEach(([q])=>gl.deleteQuery(q))
 }
 return {frames,pixels,gpu,w,h,runs}
}

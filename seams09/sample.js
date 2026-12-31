window.swapRead=()=>{
 const gl=e.getContext()
 const snap=()=>{
  const a=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
  gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,a)
  if(gl.getError()!==gl.NO_ERROR)throw Error('Pixel read failed')
  return a
 }
 const full=snap()
 const set=I.concat(R),visible=set.map(o=>o.visible)
 let clear
 try{
  for(const o of set)o.visible=false
  e.render(t,n)
  clear=snap()
 }finally{
  set.forEach((o,i)=>o.visible=visible[i])
  e.render(t,n)
 }
 return {full,clear,restored:snap()}
}
window.swapCase=({f,yaw,pitch,fit,prior,next,step})=>{
 const draw=(time,look)=>{
  const state=klk.sample(time,{yaw,pitch,fit,look,effects:true,zoom:1})
  if(state.width!==960||state.height!==540||!state.effects||state.playing)throw Error('Invalid sample')
  const result=swapRead()
  result.camera=JSON.stringify(state.camera)
  return result
 }
 const a=draw(f-step,'auto'),b=draw(f,'auto'),c=draw(f-step,prior),d=draw(f-step,next),q=draw(f,next)
 if(a.camera!==c.camera||a.camera!==d.camera||b.camera!==q.camera)throw Error('Camera mismatch')
 const diff=(aa,bb)=>{
  let n=0,sum=0,max=0
  for(let i=0;i<aa.length;i+=4){
   const v=Math.max(Math.abs(aa[i]-bb[i]),Math.abs(aa[i+1]-bb[i+1]),Math.abs(aa[i+2]-bb[i+2]))
   n+=v>=32;sum+=v;max=Math.max(max,v)
  }
  return [n,sum,max]
 }
 const compare=(x,y)=>[diff(x.full,y.full),diff(x.clear,y.clear)]
 return {actual:compare(a,b),held:compare(c,d),motion:compare(d,b),repeat:compare(a,c),match:compare(b,q),
  restore:Math.max(...[a,b,c,d,q].map(x=>diff(x.full,x.restored)[0]))}
}

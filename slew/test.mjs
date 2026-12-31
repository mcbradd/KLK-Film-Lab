const round=x=>+x.toFixed(3)
const rank=(arr,q)=>round([...arr].sort((a,b)=>a-b)[Math.ceil(arr.length*q)-1])
function replay(r,mode){
 let wall=null,position=null
 const stepError=[],offset=[],holds=[],reverse=[],phases=[]
 for(const [phase,rows] of [['initial',r.initial],['resumed',r.resumed]]){
  const minTime=phase==='resumed'?r.end[0]:0
  let first=true
  for(const [now,ctx,sample,stamp] of rows){
   if(sample<=0||stamp<=minTime)continue
   const target=sample+now-stamp
   let next=target
   if(position!==null){
    const dt=first?now-minTime:now-wall
    if(mode==='limited'||mode==='resume'){
     const predicted=position+dt
     const mismatch=target-predicted
     const allowance=first&&mode==='resume'?Math.max(0,mismatch):Math.min(dt*.5,Math.abs(mismatch))
     next=predicted+Math.sign(mismatch)*allowance
    }
    if(mode==='clamp')next=Math.max(position,target)
    if(typeof mode==='number')next=position+Math.max(dt*(1-mode),Math.min(dt*(1+mode),target-position))
    if(next<position-.001)reverse.push(now)
    if(Math.abs(next-position)<.001)holds.push(now)
    stepError.push(Math.abs(next-position-dt))
   }
   if(first)phases.push({target:round(target),start:round(next)})
   first=false
   wall=now
   position=next
   offset.push(Math.abs(next-target))
  }
 }
 return {samples:offset.length,backward:reverse.length,held:holds.length,phases,
   stepP95:rank(stepError,.95),stepMax:rank(stepError,1),offsetP95:rank(offset,.95),offsetMax:rank(offset,1)}
}
export async function run(){
 const {browser,runs}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const trials=['raw','clamp',.02,.05,.1,.25,'limited','resume'].map(mode=>{
  const passes=runs.map(r=>replay(r,mode))
  const max=k=>Math.max(...passes.map(p=>p[k]))
  const sum=k=>passes.reduce((a,b)=>a+b[k],0)
  return {mode,backward:sum('backward'),held:sum('held'),maxStepError:max('stepMax'),worstP95:max('stepP95'),worstOffsetP95:max('offsetP95'),worstOffset:max('offsetMax'),passes}
 })
 return {browser,trials}
}

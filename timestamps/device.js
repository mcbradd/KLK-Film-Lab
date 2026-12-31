import {stats} from './test.mjs'

export function mount(panel){
 const start=panel.querySelector('button'),hint=panel.querySelector('select')
 const status=panel.querySelector('output'),results=panel.querySelector('dl')
 let context,version=0
 function cancel(){
  version++
  if(context&&context.state!=='closed')context.close().catch(()=>{})
  context=null
  start.disabled=hint.disabled=false
 }
 start.onclick=async()=>{
  cancel()
  const token=version
  start.disabled=hint.disabled=true
  results.replaceChildren()
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const limit=setTimeout(()=>{
   if(token===version){cancel();status.textContent='Clock unavailable. Keep the tab visible and try again.'}
  },9000)
  try{
   const ctx=context=new AudioContext({latencyHint:hint.value})
   const silent=ctx.createConstantSource()
   silent.offset.value=0
   silent.connect(ctx.destination)
   silent.start()
   const measure=async message=>{
    status.textContent=message
    const rows=[]
    for(let i=0;i<100;i++){
     await wait(8)
     if(token!==version||document.hidden)throw Error('Interrupted')
     const {contextTime,performanceTime}=ctx.getOutputTimestamp()
     rows.push([performance.now(),ctx.currentTime*1000,contextTime*1000,performanceTime])
    }
    return stats(rows)
   }
   await ctx.resume()
   if(token!==version)return
   const initial=await measure('Sampling the output clock…')
   await ctx.suspend()
   await wait(250)
   if(token!==version)return
   await ctx.resume()
   if(token!==version)return
   const resumed=await measure('Sampling again after a short pause…')
   if(!initial.lag||!resumed.lag)throw Error('No clock')
   const cell=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;results.append(el)}
   for(const [title,data] of [['Before pause',initial],['After resume',resumed]]){
    cell('dt',title)
    cell('dd',data.lag.p50.toFixed(1)+' ms')
    cell('dd',data.backwards+' backward steps')
   }
   status.textContent='Median clock offset at '+ctx.sampleRate.toLocaleString('en-US')+' Hz. Backward steps include startup.'
  }catch{
   if(token===version)status.textContent='No usable output timestamps. Keep this tab visible or try another browser.'
  }finally{
   clearTimeout(limit)
   if(token===version)cancel()
  }
 }
 return ()=>{cancel();status.textContent='';results.replaceChildren();start.onclick=null}
}

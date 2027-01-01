import {clipAt,span,end,decodedBytes,sample,compare,clips} from './test.mjs'

// At most one request is in flight. Keep the live pose until its replacement
// arrives. For immutable clips the newest request for the same clip can reuse
// the reply, but the pose must be evaluated at the newest fractional time.
export function createReader(show,fail){
  const worker=new Worker(new URL('./decode.mjs',import.meta.url),{type:'module'})
  const stats={allocatedSlots:0,sent:0,mainDetached:0,workerDetached:0,accepted:0,discarded:0,shown:null}
  function allocate(){
    if(++stats.allocatedSlots>2) throw Error('Exceeded slot budget')
    return new ArrayBuffer(decodedBytes)
  }
  let current=null, spare=allocate(), wanted, loading=false
  worker.onerror=fail
  function update(){
    const index=clipAt(wanted)
    if(current?.index===index){
      const local=wanted-index*span
      const pose=sample(current.values,local)
      const last=index===clips-1?span:span-1
      const control=sample(current.values,Math.min(local,last))
      stats.shown=wanted
      show({time:wanted,index,pose,control,error:compare(pose,wanted),miss:compare(control,wanted)})
    }else if(!loading){
      loading=true
      worker.postMessage({index,buffer:spare},[spare])
      stats.sent++
      if(spare.byteLength===0) stats.mainDetached++
      spare=null
    }
  }
  worker.onmessage=({data})=>{
    if('released' in data){
      if(data.released) stats.workerDetached++
      return
    }
    loading=false
    if(data.index===clipAt(wanted)){
      spare=current?.values.buffer ?? allocate()
      current={index:data.index,values:new Int16Array(data.buffer)}
      stats.accepted++
    }else{
      spare=data.buffer
      stats.discarded++
      // A seek back to the current clip was already displayed synchronously.
      if(current?.index===clipAt(wanted)) return
    }
    update()
  }
  return {
    seek(t){
      if(!Number.isFinite(t)||t<0||t>end) throw Error('Outside track')
      wanted=t
      update()
    },
    status:()=>({...stats,loading,owned:Number(Boolean(spare))+Number(Boolean(current))}),
    close(){
      worker.terminate()
      current=spare=null
      loading=false
    }
  }
}

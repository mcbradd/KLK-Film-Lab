import {pack,decode,clips,decodedBytes} from './test.mjs'

const archive=Array.from({length:clips},(_,index)=>pack(index))
self.onmessage=({data:{index,buffer}})=>{
  if(!archive[index] || buffer.byteLength!==decodedBytes) throw Error('Bad slot request')
  decode(archive[index],buffer)
  self.postMessage({index,buffer},[buffer])
  self.postMessage({released:buffer.byteLength===0})
}

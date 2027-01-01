import {pack,reader,sample} from './codec.mjs'
import {sequence,topology,normals,count,last} from './fan.mjs'

function check(condition,message){if(!condition)throw Error(message)}
function equal(a,b){
  const x=new Uint32Array(a.buffer),y=new Uint32Array(b.buffer)
  for(let i=0;i<x.length;i++)if(x[i]!==y[i])throw Error('Word mismatch at '+i)
}

export function schedules(){
  const forward=Array.from({length:last*2+1},(_,i)=>i/2)
  return {
    forward,
    reverse:forward.slice().reverse(),
    hold:forward.map(()=>31.875),
    jump:forward.map((_,i)=>((i*719)%1536)/16)
  }
}

export function run(){
  const rows=sequence(),faces=topology()
  const positions=new Float32Array(count*3),reference=positions.slice()
  const shaded=positions.slice(),expected=positions.slice()
  const fullBytes=rows.length*positions.byteLength
  const trials=[]
  for(const block of [2,4,8,16]){
    const packed=pack(rows,block)
    const {key,slotBytes}=reader(packed)
    for(let i=0;i<rows.length;i++)equal(rows[i],key(i))
    const runs={}
    for(const [mode,frames] of Object.entries(schedules())){
      const {key,stats}=reader(packed)
      let joins=0
      for(const frame of frames){
        sample(key,frame,positions)
        sample(k=>rows[k],frame,reference)
        equal(positions,reference)
        normals(positions,faces,shaded)
        normals(reference,faces,expected)
        equal(shaded,expected)
        if(frame%1 && Math.ceil(frame)%block===0)joins++
      }
      runs[mode]={seeks:frames.length,joins,decoded:stats.rows,bytesRead:stats.bytes}
    }
    const storage=packed.bytes.byteLength+packed.offsets.byteLength+slotBytes
    check(runs.hold.decoded===2,'Hold cache miss')
    check(runs.forward.decoded===97 && runs.reverse.decoded===97,'Sequential decode count')
    check(runs.jump.decoded===373,'Jump decode count')
    trials.push({block,storage,slotBytes,indexBytes:packed.offsets.byteLength,runs})
  }
  // Deliberately include a sign crossing and a full
  // signed wrap. The keys must survive as bits, including negative zero.
  const edge=[new Float32Array([0,-0,1,-1]),new Float32Array([-0,0,-1,1])]
  const {key}=reader(pack(edge,2))
  equal(key(1),edge[1])
  const deltas=[-129,-128,127,128,-32769,-32768,32767,32768,-8388609,-8388608,8388607,8388608,1]
  const zero=new Float32Array(deltas.length)
  const changed=new Float32Array(new Int32Array(deltas).buffer)
  const testTrack=pack([zero,changed],2)
  const envelope=new Uint8Array(testTrack.bytes.byteLength+11)
  envelope.set(testTrack.bytes,11)
  const sliced=reader({...testTrack,bytes:envelope.subarray(11)})
  equal(sliced.key(0),zero)
  equal(sliced.key(1),changed)
  return {vertices:count,keys:rows.length,fullBytes,trials}
}
if(typeof process!=='undefined' && process.argv[1]?.endsWith('test.mjs'))console.log(JSON.stringify(run(),null,2))

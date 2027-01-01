import {pack,reader,sample} from './codec.mjs'
import {sequence,count} from './fan.mjs'
import {schedules} from './test.mjs'
import {cpus} from 'node:os'
import {writeFileSync} from 'node:fs'

const rows=sequence(),packed=pack(rows,8)
const output=new Float32Array(count*3)
function trial(frames,compact){
  const key=compact?reader(packed).key:i=>rows[i]
  const begin=performance.now()
  for(const frame of frames)sample(key,frame,output)
  return performance.now()-begin
}
const timings={}
for(const [name,frames] of Object.entries(schedules())){
  const series={full:[],packed:[]}
  for(let i=-3;i<9;i++){
    for(const method of i%2?['full','packed']:['packed','full']){
      const ms=trial(frames,method==='packed')
      if(i>=0)series[method].push(Number(ms.toFixed(4)))
    }
  }
  timings[name]=Object.fromEntries(Object.entries(series).map(([method,values])=>
    [method,{medianMs:values.slice().sort((a,b)=>a-b)[4],trialsMs:values}]))
}
const result={node:process.version,cpu:cpus()[0].model,block:8,framesPerTrial:193,timings}
const text=JSON.stringify(result,null,2)+'\n'
if(process.argv.includes('--save'))writeFileSync(new URL('timing.json',import.meta.url),text)
console.log(text)

import events from './input.mjs'
export function run(){
 const extent=2,side=256,life=36
 function rebuild(f,list){
  const map=new Float32Array(side*side)
  for(const [start,,x,z] of list){
   if(f<start||f>=start+life)continue
   const u=(x/extent+.5)*side,v=(z/extent+.5)*side
   for(let i=Math.floor(u)-12;i<=u+12;i++)for(let j=Math.floor(v)-12;j<=v+12;j++){
    const w=Math.max(0,1-((i-u)**2+(j-v)**2)/144)
    map[j*side+i]=Math.max(map[j*side+i],w*(1-(f-start)/life))
   }
  }
  return map
 }
 const seen=new Set(),stats={events:events.length,frames:361,gridBytes:side*side*4,maxActive:0,historyMismatch:0,indexedMismatch:0,peakDelta:0}
 for(let n=0;n<361;n++){
  const f=(n*137+300)%361
  events.forEach(e=>{if(e[0]===f)seen.add(e)})
  const active=events.filter(e=>e[0]<=f&&f<e[0]+life)
  stats.maxActive=Math.max(stats.maxActive,active.length)
  const truth=rebuild(f,events),sparse=rebuild(f,active),history=rebuild(f,seen)
  let err=0,other=0
  for(let i=0;i<truth.length;i++){
   err=Math.max(err,Math.abs(truth[i]-history[i]))
   other=Math.max(other,Math.abs(truth[i]-sparse[i]))
  }
  stats.peakDelta=Math.max(stats.peakDelta,err)
  if(err)stats.historyMismatch++
  if(other)stats.indexedMismatch++
 }
 return stats
}

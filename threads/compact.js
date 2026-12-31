{
 const mask=globalThis.cullThreads?z.value.reduce((bits,w,i)=>bits|(w>=.001?1<<i:0),0):63
 globalThis.laneMask=Ie>.003?z.value.reduce((bits,w,i)=>bits|(w>=.001?1<<i:0),0):0
 for(const mesh of Z){
  const geo=mesh.geometry
  if(!geo.full){
   geo.full=['track','body','fuzz'].map(k=>[geo.attributes[k],geo.attributes[k].array.slice()])
   geo.mask=63
  }
  if(!mesh.visible||geo.mask===mask)continue
  geo.mask=mask
  const lanes=geo.full[1][1]
  let n=0
  for(let i=0;i<lanes.length;i+=4){
   if(!(mask&(1<<lanes[i+2])))continue
   for(const [attr,all] of geo.full)attr.array.set(all.subarray(i,i+4),n*4)
   n++
  }
  for(const [attr] of geo.full)attr.needsUpdate=true
  geo.instanceCount=n
 }
}

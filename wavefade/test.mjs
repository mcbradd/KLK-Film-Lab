import data from './samples.mjs'
export function run(){
 const {angles,rows}=data
 const frames=[303,307,310,312,315]
 const columns=['meanOpacity','aboveThreshold','frontOverlap','peakFrontOpacity','meanExterior']
 const methods=Object.keys(rows[0].methods)
 if(angles.length!==62||rows.length!==360||angles.some(([f,d,n,a],i)=>f!==279+i||d!==1||a.length!==72))throw Error('Camera grid')
 for(const [i,r] of rows.entries()){
  if(r.frame!==frames[Math.floor(i/72)]||r.yaw!==5*(i%72))throw Error('Pose grid')
  if(r.methods.preserve[2]||r.methods.box[2]||r.methods.hardDepth[2]||r.methods.softDepth[2])throw Error('Actor overlap')
 }
 const active=rows.filter(r=>[307,310,312].includes(r.frame))
 const summary=Object.fromEntries(methods.map(name=>{
  const rear=active.filter(r=>r.yaw===180).map(r=>r.methods[name])
  const above=active.map(r=>r.methods[name][1])
  const overlap=active.map(r=>r.methods[name][2])
  return [name,{rear,minimumAbove:Math.min(...above),maximumOverlap:Math.max(...overlap),totalOverlap:overlap.reduce((a,b)=>a+b,0)}]
 }))
 return {frames,columns,angles,rows,summary,points:144,threshold:.18}
}

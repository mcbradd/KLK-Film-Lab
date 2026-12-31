import data from './samples.mjs'
export function run(){
 const {reference,r09,star,checks,depthTests,head,glove,depthAtMaxPixelShift}=data
 const frames=[36,42,54]
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const shift=a=>dist(a[0],a[2])
 const cameraError=r09.map((p,i)=>dist(p,star[i]))
 const features=matrix=>{
  if(matrix.length!==3||matrix.some(r=>r.length!==3))throw Error('Projection grid')
  const actual=matrix.map((v,i)=>v[i][0])
  const fixedCamera=matrix.map(v=>v[0][0])
  const fixedPose=matrix[0].map(v=>v[0])
  return {actual,fixedCamera,fixedPose,grid:matrix}
 }
 if(checks.length!==10||Math.max(...cameraError)>.3)throw Error('Center check')
 const range=col=>[Math.min(...checks.map(c=>c[col])),Math.max(...checks.map(c=>c[col]))]
 return {frames,reference,r09,star,checks,depthTests,depthAtMaxPixelShift,cameraError,referenceShift:shift(reference),videoShift:shift(r09),projectedShift:shift(star),referenceRange:range(2),videoRange:range(3),head:features(head),glove:features(glove)}
}

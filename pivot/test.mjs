import evidence from './samples.mjs'
const round=n=>+n.toFixed(6)
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b))))*180/Math.PI
const unit=v=>v.map(x=>x/Math.hypot(...v))
const axis=(a,b)=>unit(a.map((n,i)=>n+b[i]))
function measure(rows,i,normal){
  const a=rows.reduce((m,r)=>r[i][1]<m[i][1]?r:m)
  const b=rows.reduce((m,r)=>r[i][1]>m[i][1]?r:m)
  const center=axis(a[i],b[i])
  const half=angle(a[i],b[i])/2
  const angles=rows.map(r=>angle(center,r[i]))
  if(Math.max(...angles)-half>1e-7)throw Error('Bisector is not enclosing')
  const test=(name,values,limit)=>{
    const excess=values.map(v=>Math.max(0,v-limit))
    const misses=excess.filter(x=>x>1e-7).length
    const maxGapMM=round(Math.max(...excess.map((e,index)=>2*rows[index][5]*Math.sin(e*Math.PI/360))))
    return {name,halfAngleDeg:round(limit),misses,maxGapMM}
  }
  const fromNormal=rows.map(r=>angle(normal,r[i]))
  const peakRate=rows.slice(1).map((r,j)=>angle(r[i],rows[j][i])*24/(r[0]-rows[j][0]))
  const max=Math.max(...peakRate)
  return {axis:center.map(round),extremeFrames:[a[0],b[0]],minimumHalfAngleDeg:round(half),
    axisTiltDeg:round(angle(center,normal)),normalAlignedHalfAngleDeg:round(Math.max(...fromNormal)),
    peakDegreesPerSecond:round(max),peakInterval:[rows[peakRate.indexOf(max)][0],rows[peakRate.indexOf(max)+1][0]],
    tests:[test('Normal aligned',fromNormal,40),test('Near miss',angles,34),
      test('Minimum',angles,half),test('Rounded',angles,35),test('Margin',angles,40)]}
}
function activeRate(keys){
  const radius=Math.hypot(8,9.5)
  let peak=0,when=0
  for(let i=1;i<keys.length;i++){
    const [start,a]=keys[i-1],[end,b]=keys[i]
    for(let j=0;j<=1024;j++){
      const t=j/1024
      const y=5+a+(b-a)*t*t*(3-2*t)
      const dy=(b-a)*6*t*(1-t)*24/(end-start)
      const rate=Math.abs(radius*dy/(radius*radius+y*y))*180/Math.PI
      if(rate>peak){peak=rate;when=start+t*(end-start)}
    }
  }
  return {degreesPerSecond:round(peak),frame:round(when)}
}
export function run(){
  const {rows,...meta}=evidence
  if(rows.length!==829||meta.maxTransform>1e-6||meta.maxSkinCheck>1e-9||meta.maxModeledError>1e-6||
    rows.some((r,i)=>!r[7]||i&&r[0]<=rows[i-1][0]))throw Error('Sample mismatch')
  return {...meta,poses:rows.length,analyticRate:activeRate(meta.keys),collar:measure(rows,1,meta.normal),rail:measure(rows,2,[0,0,1])}
}

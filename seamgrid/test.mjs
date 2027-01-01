import {last,precision,pose,trace,local,shared} from './motion.mjs'
const round=n=>+n.toFixed(8)
function assert(ok,msg){if(!ok)throw Error(msg)}
function test(bits,common) {
  let gap=0,overlap=0,absolute=0,peakFrame=0,peakX=0,open=0,crossed=0
  let sq=0,count=0
  const samples=[]
  for(let i=0;i<=4*last;i++){
    const frame=i/4, surfaces=pose(frame,bits,common), source=pose(frame)
    const ideal=trace(source), s=trace(surfaces)
    assert(!ideal.gap && !ideal.overlap,'Input has a fault')
    if(s.gap>gap){
      peakFrame=frame
      peakX=s.branches.flat().find(p=>p.delta===s.gap).x
    }
    gap=Math.max(s.gap,gap)
    overlap=Math.max(s.overlap,overlap)
    if(s.gap>0) open++
    if(s.overlap>0) crossed++
    for(const [j,strip] of surfaces.entries()) for(const [col,p] of strip.entries()){
      assert(p[2]>p[1],'Inverted pad')
      for(const k of [1,2]){
        const d=p[k]-source[j][col][k]
        absolute=Math.max(absolute,Math.abs(d))
        sq+=d*d
        count++
      }
    }
    samples.push(JSON.stringify(surfaces))
  }
  assert(samples[0]===samples.at(-1),'Loop changed')
  for(let i=4*last;i>=0;i--)assert(samples[i]===JSON.stringify(pose(i/4,bits,common)),'Reverse seek changed')
  return {gapMM:round(gap),overlapMM:round(overlap),peakErrorMM:round(absolute),
    rmsErrorMM:round(Math.sqrt(sq/count)),open,crossed,peakFrame,peakX}
}
export function run(){
  const trials=precision.map(bits=>{
    const separate=test(bits,false),together=test(bits,true)
    assert(separate.open>0 && separate.crossed>0 && !together.open && !together.crossed,'Contact')
    return {bits,separate,together}
  })
  return {samples:4*last+1,localMM:local,sharedMM:shared,trials}
}

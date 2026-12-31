import data from './samples.mjs'

export function run(){
  const {rows,...meta}=data
  if(meta.captures!==136||rows.length!==102||meta.errors.length)throw Error('Invalid capture grid')
  const groups=[]
  for(const probe of ['authored','low'])for(const mode of ['ankle','constrained','depth']){
    const matching=rows.filter(r=>r[1]===probe&&r[2]===mode)
    if(matching.length!==17||new Set(matching.map(r=>r[0])).size!==17)throw Error('Incomplete view')
    const sum=i=>matching.reduce((total,r)=>total+r[i],0)
    const peak=i=>Math.max(...matching.map(r=>r[i]))
    groups.push({probe,mode,frames:matching.length,changedFrames:matching.filter(r=>r[3]>0).map(r=>r[0]),
      totalPixels:sum(3),peakPixels:peak(3),strongPixels:sum(4),peakChannelDelta:peak(5),
      outsidePixels:sum(6),activeFrames:matching.filter(r=>r[7]>0).length})
  }
  return {...meta,groups}
}

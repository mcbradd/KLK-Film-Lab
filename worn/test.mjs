import data from './samples.mjs'
export function run(){
  const {rows,patches,hashes}=data
  const columns=['frame','look','wings','p95','peak','longP95','longPeak','negative','minCosine','bodyP95','bodyPeak','bodyNegative','bodyMinCosine']
  if(rows.length!==367||rows.filter(r=>Number.isInteger(r[0])).some((r,i)=>r[0]!==i))throw Error('Frame grid')
  for(const r of rows){
    if(r[1]!==(r[0]<101?'Start':r[0]<298?'Mid':'Final')||r[2]!==+(r[0]>=155&&r[0]<298))throw Error('Wardrobe')
    if(r.length!==columns.length||!r.slice(2).every(Number.isFinite))throw Error('Invalid data')
  }
  const looks={}
  for(const look of Object.keys(patches)){
    const group=rows.filter(r=>r[1]===look)
    const extrema={}
    for(let i=3;i<columns.length;i++){
      const sign=columns[i].endsWith('Cosine')?-1:1
      const winner=group.reduce((a,b)=>sign*(b[i]-a[i])>0?b:a)
      extrema[columns[i]]={value:winner[i],frame:winner[0]}
    }
    looks[look]={samples:group.length,negativeFrames:group.filter(r=>r[7]>0).length,...extrema}
  }
  return {hashes,patches,columns,looks,switches:rows.filter(r=>[101,155,298].some(f=>Math.abs(r[0]-f)<=.0625)),rows}
}

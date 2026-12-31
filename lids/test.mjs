import samples from './samples.mjs'
export function run(){
  const {counts,rows}=samples
  const columns=['frame','yaw','isolated','head']
  const measures=['R pupil','R inner','R iris','L pupil','L inner','L iris']
  const frames=[...new Set(rows.map(r=>r[0]))]
  const yaws=[-30,0,30]
  if(frames.length!==36||rows.length!==108)throw Error('Sample grid')
  for(const [i,[f,yaw,a,b]] of rows.entries()){
    if(f!==frames[Math.floor(i/3)]||yaw!==yaws[i%3]||a.length!==6||b.length!==6||a.some((v,j)=>v>counts.flat()[j]||v<b[j]||b[j]<0))throw Error('Exposure check')
  }
  const closed=frames.filter(f=>rows.filter(r=>r[0]===f).every(r=>r[2][0]===0&&r[2][3]===0))
  const innerClosed=closed.filter(f=>rows.filter(r=>r[0]===f).every(r=>r[2][1]===0&&r[2][4]===0))
  const maxOcclusion=measures.map((label,i)=>{
    const drop=rows.map(r=>100*(r[2][i]-r[3][i])/counts.flat()[i])
    const index=drop.indexOf(Math.max(...drop))
    return {label,frame:rows[index][0],yaw:rows[index][1],points:drop[index]}
  })
  return {frames,yaws,columns,measures,counts,closed,innerClosed,maxOcclusion,rows}
}

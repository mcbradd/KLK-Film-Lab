const round=n=>+n.toFixed(3)
export async function run(){
 const read=async n=>(await fetch(new URL('./'+n+'.json',import.meta.url))).json()
 const [m,d,o]=await Promise.all(['matches','trace','orbit'].map(read))
 if(m.cases.length!==16||Object.values(m.restored).some(v=>v!==0))throw Error('Incomplete frame return')
 if([d,o].some(t=>t.chrome!==m.chrome||t.info.width!==1920||t.info.height!==1080))throw Error('Mixed browser')
 const runs=[d,o].flatMap((t,k)=>t.runs.map(({name,build,rows,prep,key},i)=>{
  if(name!==['baseline','review','review','baseline'][i]||build!==m.hashes[name])throw Error('Build order')
  if(rows[0][3]>=1||rows.at(-1)[3]!==360)throw Error('Incomplete play')
  const gaps=rows.slice(1).map((r,j)=>r[0]-rows[j][0])
  const sorted=[...gaps].sort((a,b)=>a-b)
  const arc=k?rows.slice(1).reduce((sum,r,j)=>sum+(r[5]-rows[j][5]+540)%360-180,0):0
  if(k&&(!rows.every(r=>r[6]&&r[7])||arc<355||arc>365))throw Error('Incomplete orbit')
  return {name,view:k?'orbit':'directed',callbacks:rows.length,preparation:round(prep.total),
   startMS:round(rows[0][2]-key[0]),p95:round(sorted[Math.ceil(.95*gaps.length)-1]),
   peak:round(sorted.at(-1)),late:gaps.filter(g=>g>1000/24).length,
   peakFrame:round(rows[gaps.indexOf(sorted.at(-1))][3]),arc:round(arc)}
 }))
 if(runs.length!==8)throw Error('Missing playback')
 return {chrome:m.chrome,renderer:d.info.renderer,runs,cases:m.cases,
  outside:m.cases.reduce((n,c)=>n+c.outside,0),peakResidual:Math.max(...m.cases.map(c=>c.maxError)),
  returned:Object.keys(m.restored).length}
}

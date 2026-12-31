export async function run(){
  const {poses,wideSearch,starMotion}=await (await fetch(new URL('./result.json',import.meta.url))).json()
  if(poses.map(p=>p.frame).join()!=='36,42,54'||wideSearch.length!==3)throw Error('Missing pose')
  const round=x=>+x.toFixed(4)
  const angle=p=>Math.atan2(p.camera[0]-p.target[0],p.camera[2]-p.target[2])*180/Math.PI
  const distance=p=>Math.hypot(...p.camera.map((v,i)=>v-p.target[i]))
  const delta=(a,b)=>(b-a+540)%360-180
  const intervals=[[0,1],[1,2],[0,2]].map(([i,j])=>{
    const a=poses[i],b=poses[j]
    return {start:a.frame,end:b.frame,
      cameraM:b.camera.map((v,k)=>round(v-a.camera[k])),
      cameraYaw:round(delta(angle(a),angle(b))),scaleAtZ0:round(distance(a)/distance(b)),
      pelvis:round(delta(a.pelvis,b.pelvis)),chest:round(delta(a.chest,b.chest)),head:round(delta(a.head,b.head))}
  })
  const pass=r=>r.correlation>=.7&&r.returnError<=2
  const summarize=rows=>rows.map(({start,end,patches})=>{
    const matches=patches.filter(pass)
    return {start,end,support:matches.length,peakPixels:round(Math.max(...matches.map(r=>Math.hypot(r.dx,r.dy))))}
  })
  const stable=wideSearch[0].patches.flatMap((p,i)=>{
    const matches=wideSearch.map(pair=>pair.patches[i])
    const [a,b,c]=matches
    if(matches.some(r=>r.center.join()!==p.center.join()))throw Error('Patch identity changed')
    if(!matches.every(pass)||Math.hypot(a.dx+b.dx-c.dx,a.dy+b.dy-c.dy)>3)return []
    return [Math.max(...matches.map(r=>Math.hypot(r.dx,r.dy)))]
  })
  return {intervals,narrow:summarize(starMotion),wide:summarize(wideSearch),
    cycleSupport:stable.length,cyclePeakPixels:round(Math.max(...stable))}
}

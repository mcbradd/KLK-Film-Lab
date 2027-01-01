// Millimeters. The sleeve runs along Z. Contact uses its circular XY section.
export const count=26, radius=76, fps=24, end=72, steps=6, peak=30
export const axisX=-18
export const width=i=>18*(1-.94*(i/count)**3.4)
export function height(frame,travel) {
  const t=Math.min(1,frame/peak,(end-frame)/peak)
  return -268 + travel*t*t*(3-2*t)
}
// Signed distance to the enclosing segment capsule. A negative value indicates overlap.
export function gap(a,b,y,i){
  const x=a[0]-axisX,v=a[1]-y,dx=b[0]-a[0],dy=b[1]-a[1]
  const t=Math.max(0,Math.min(1,-(x*dx+v*dy)/(dx*dx+dy*dy||1)))
  return Math.hypot(x+t*dx,v+t*dy)-radius-width(i)
}
export const clearance=(p,y)=>Math.min(...p.slice(1).map((b,i)=>gap(p[i],b,y,i)))
export function solve(travel=275){
  if(!Number.isFinite(travel)||travel<0||travel>300) throw Error('Travel outside 0–300 mm')
  const rest=Array.from({length:count+1},(_,i)=>{
    const u=i/count
    return [-102+148*u+15*Math.sin(5.7*u),232-372*u,14*Math.sin(4*u)]
  })
  const copy=p=>p.map(v=>v.slice())
  const p=copy(rest),prev=copy(p),poses=[copy(p)]
  const lengths=rest.slice(1).map(([x,y,z],i)=>Math.hypot(x-rest[i][0],y-rest[i][1],z-rest[i][2]))
  const dt=1/(fps*steps),drag=Math.exp(-8*dt)
  for(let s=1;s<=end*steps;s++){
    const f=s/steps,y=height(f,travel)
    const gust=18*Math.sin(2*Math.PI*f/end)
    for(let i=1;i<=count;i++)for(let d=0;d<3;d++){
      const x=p[i][d]
      const target=rest[i][d]+(d===0?gust*i/count:0)
      p[i][d]+=drag*(x-prev[i][d])+dt*dt*115*(target-x)
      prev[i][d]=x
    }
    for(let pass=0;pass<16;pass++){
      // Resist sharp bends by relaxing toward the rest second difference.
      for(let i=1;i<count;i++)for(let d=0;d<3;d++){
        const delta=j=>p[j][d]-rest[j][d]
        p[i][d]+=.032*(delta(i-1)+delta(i+1)-2*delta(i))
      }
      for(let k=1;k<=count;k++){
        const i=pass%2?k:count+1-k
        const a=p[i-1],b=p[i]
        const dist=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
        const scale=(1-lengths[i-1]/dist)/(i===1?1:2)
        for(let d=0;d<3;d++){
          const correction=(b[d]-a[d])*scale
          if(i!==1)a[d]+=correction
          b[d]-=correction
        }
      }
      for(let i=1;i<=count;i++){
        const x=p[i][0]-axisX,v=p[i][1]-y,r=Math.hypot(x,v)
        const bound=radius+width(i-1)+2
        if(r<bound){p[i][0]=axisX+x*bound/r;p[i][1]=y+v*bound/r}
      }
    }
    if(s%steps===0)poses.push(copy(p))
  }
  return poses
}

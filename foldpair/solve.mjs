// All lengths in mm. The displayed swatch extrudes this polyline along Z.
export const count=28, fps=24, end=72, peak=36, steps=4, dx=3, half=192, depth=112
export const width=i=>12*(1-.95*(i/count)**3)
export function profile(f,lift){
  const t=f/end,c=-130+275*t,amp=lift*Math.sin(Math.PI*t)**2
  return Array.from({length:2*half/dx+1},(_,i)=>{
    const x=i*dx-half,u=(x-c)/39
    return 4*Math.sin(.049*x)+amp*(Math.exp(-u*u)+.31*Math.exp(-((u+1.76)**2)*2))
  })
}
export function height(row,x){
  const t=Math.max(0,Math.min(row.length-1,(x+half)/dx)),i=Math.min(row.length-2,Math.floor(t))
  return row[i]+(row[i+1]-row[i])*(t-i)
}
// Split a straight hair segment at every crossed cloth facet boundary.
// The signed height is affine on each piece, so its minimum is at an end.
export function pieces(p,row,visit){
  for(let i=0;i<count;i++){
    let a=p[i],b=p[i+1]
    if(a[0]>b[0])[a,b]=[b,a]
    let left=a
    for(let x=(Math.floor((a[0]+half)/dx)+1)*dx-half;x<b[0];x+=dx){
      const t=(x-a[0])/(b[0]-a[0])
      const right=[x,a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
      visit(left,right,i);left=right
    }
    visit(left,b,i)
  }
}
export function gap(p,row){
  let g=Infinity
  pieces(p,row,(a,b)=>{g=Math.min(g,a[1]-height(row,a[0]),b[1]-height(row,b[0]))})
  return g
}
// A conservative vertical projection. Use the highest arc over the cloth
// samples and pad for sample spacing and bending between hair nodes.
const arcs=Array.from({length:count+1},(_,i)=>{
  const r=width(Math.max(0,i-1))+4.5
  return Array.from({length:13},(_,j)=>Math.sqrt(Math.max(0,r*r-((j-6)*dx)**2)))
})
function lock(id){
  const rest=Array.from({length:count+1},(_,i)=>{
    const u=i/count
    return [-150+(id?273:302)*u,25+(id?75:100)*(1-u)**3+5*Math.cos(u*7+id),
      (id?1:-1)*(38+15*Math.sin(4.1*u+id))]
  })
  const copy=p=>p.map(v=>v.slice())
  const p=copy(rest),prev=copy(rest)
  const lengths=rest.slice(1).map(([x,y,z],i)=>Math.hypot(x-rest[i][0],y-rest[i][1],z-rest[i][2]))
  const dt=1/(fps*steps),drag=Math.exp(-11*dt)
  return (row,f)=>{
    if(!f)return copy(rest)
    const gust=17*Math.sin(2*Math.PI*f/end)
    for(let i=1;i<=count;i++)for(let d=0;d<3;d++){
      const v=p[i][d],target=rest[i][d]+(d===2?gust*i/count:0)
      p[i][d]+=drag*(v-prev[i][d])+dt*dt*75*(target-v)
      prev[i][d]=v
    }
    for(let pass=0;pass<30;pass++){
      for(let i=1;i<count;i++)for(let d=0;d<3;d++){
        const delta=j=>p[j][d]-rest[j][d]
        p[i][d]+=.012*(delta(i-1)+delta(i+1)-2*delta(i))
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
        const u=(p[i][0]+half)/dx,x=Math.floor(u),t=u-x,arc=arcs[i]
        let y=p[i][1]
        for(let j=0;j<arc.length;j++)if(arc[j])y=Math.max(y,(1-t)*row[x+j-6]+t*row[x+j-5]+arc[j])
        p[i][1]=y
      }
    }
    return copy(p)
  }
}
export function solve(lift){
  const locks=[lock(0),lock(1)],frames=[]
  for(let s=0;s<=end*steps;s++){
    const row=profile(s/steps,lift),p=locks.map(update=>update(row,s/steps))
    if(!(s%steps))frames.push(p)
  }
  return frames
}

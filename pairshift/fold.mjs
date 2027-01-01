// One indexed mesh, with locally disconnected patches. IDs are stable across poses.
const eps=1e-9
const add=(a,b)=>a.map((x,i)=>x+b[i])
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const scale=(p,s)=>p.map(x=>x*s)
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const edges=p=>p.map((a,i)=>[a,p[(i+1)%3]])
const normal=([a,b,c])=>cross(sub(b,a),sub(c,a))
const inside=(p,t,n,tol)=>edges(t).every(([a,b])=>dot(cross(sub(b,a),sub(p,a)),n)>tol)

export function pose(step,mode='swap'){
  const t=step/40, u=mode==='rigid'?0:t
  const points=[[-4,-1.7,0],[-2,1.7,0],[0,-1.7,0],[2,1.7,0],[4,-1.7,0]]
  const faces=[['A',0,1,2],['B',1,2,3],['C',2,3,4]]
  // P stays put, Q rises and R descends. Lift revises only R.
  const heights=[-1.42,-1.42+2.15*u,mode==='lift'?.73:.73-2.15*u]
  heights.forEach((h,i)=>{
    const x=2*i-2,k=points.length
    points.push([x-.91,0,1.26],[x+.91,0,1.26],[x,0,h])
    faces.push(['PQR'[i],k,k+1,k+2])
  })
  if(mode==='rigid'){
    const c=Math.cos(.22*t),s=Math.sin(.22*t)
    points.forEach(([x,y,z],i)=>points[i]=[x*c-y*s+.12*t,x*s+y*c,z+.14*t])
  }
  return {points,faces}
}

// Cut both sets of edges by the opposing plane. Keep only proper interior
// segments. This tolerance is for the synthetic coordinates in this fixture.
export function crossing(A,B){
  const n=normal(A),m=normal(B),hits=[]
  if(Math.hypot(...cross(n,m))<eps)return null
  function cuts(S,T,N){
    for(const [a,b] of edges(S)){
      const d=dot(sub(a,T[0]),N),e=dot(sub(b,T[0]),N)
      if(Math.abs(d-e)<eps)continue
      const t=d/(d-e)
      if(t< -eps||t>1+eps)continue
      const p=add(a,scale(sub(b,a),t))
      if(inside(p,T,N,-eps))hits.push(p)
    }
  }
  cuts(A,B,m)
  cuts(B,A,n)
  if(hits.length<2)return null
  const a=hits[0],b=hits.find(p=>Math.hypot(...sub(p,a))>eps)
  if(!b)return null
  const mid=scale(add(a,b),.5)
  return inside(mid,A,n,eps)&&inside(mid,B,m,eps)?[a,b]:null
}

export function scan({points,faces}){
  if(new Set(faces.map(f=>f[0])).size!==faces.length)throw Error('Duplicate face ID')
  const pairs={}
  for(let i=0;i<faces.length;i++)for(let j=i+1;j<faces.length;j++){
    const [a,...v]=faces[i],[b,...w]=faces[j]
    if(v.some(k=>w.includes(k)))continue
    const seg=crossing(v.map(k=>points[k]),w.map(k=>points[k]))
    if(seg)pairs[[a,b].sort().join('–')]=seg
  }
  return pairs
}

export const reference=scan(pose(0))
export function compare(pairs,base=reference){
  const keys=Object.keys(pairs).sort()
  return {
    total:keys.length,
    kept:keys.filter(id=>id in base),
    added:keys.filter(id=>!(id in base)),
    cleared:Object.keys(base).sort().filter(id=>!(id in pairs))
  }
}

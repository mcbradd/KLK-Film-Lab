import {pose,scan,compare,crossing} from './fold.mjs'
function check(ok,label){if(!ok)throw Error('Pair identity: '+label)}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

// Independent separating-axis test. The two face normals and all nonzero
// edge cross products must overlap strictly. Coplanar faces are out of scope.
function oracle({faces,points}){
  const delta=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]]
  const directions=([a,b,c])=>[delta(b,a),delta(c,b),delta(a,c)]
  const axis=(a,b)=>[0,1,2].map(i=>{
    const j=(i+1)%3,k=(i+2)%3
    return a[j]*b[k]-a[k]*b[j]
  })
  const project=(v,t)=>t.map(p=>v[0]*p[0]+v[1]*p[1]+v[2]*p[2])
  const ids=[]
  for(const [a,...i] of faces)for(const [b,...j] of faces){
    if(a>=b||new Set([...i,...j]).size!==6)continue
    const s=i.map(k=>points[k]),t=j.map(k=>points[k])
    const u=directions(s),v=directions(t)
    const axes=[axis(...u),axis(...v),...u.flatMap(x=>v.map(y=>axis(x,y)))]
    if(axes.every(n=>{
      if(Math.hypot(...n)<1e-10)return true
      const x=project(n,s),y=project(n,t)
      return Math.max(...x)>Math.min(...y)+1e-9&&Math.max(...y)>Math.min(...x)+1e-9
    }))ids.push(a+'–'+b)
  }
  return ids.sort()
}
function shuffled(mesh,step){
  const faces=mesh.faces.map(([id,a,b,c])=>[id,c,b,a])
  for(let i=faces.length-1;i>0;i--){
    const j=(step*17+i*3)%(i+1)
    ;[faces[i],faces[j]]=[faces[j],faces[i]]
  }
  return {faces,points:mesh.points.map(([x,y,z])=>[y+4,z*.8-x*.6-3,x*.8+z*.6+1])}
}
function controls(){
  // The two faces cross beyond the shared vertex. Splitting the index
  // preserves the coordinates while changing the adjacency policy.
  const points=[[0,0,0],[3,0,0],[0,3,0],[1,1,1],[1,1,-1],[0,0,0]]
  const fixture=k=>({points,faces:[['X',0,1,2],['Y',k,3,4]]})
  for(const k of [0,5]){
    const ids=Object.keys(scan(fixture(k)))
    check(equal(ids,oracle(fixture(k)))&&ids.length===(k===0?0:1),'vertex policy')
  }
  const floor=points.slice(0,3),wide=[[-5,1,-2],[8,1,-2],[1,1,3]]
  for(const seg of [crossing(floor,wide),crossing(wide,floor)]){
    check(seg&&equal(seg.map(p=>Math.round(p[0])).sort(),[0,2]),'only sheet edges pierce')
  }
  check(!crossing(floor,floor),'coplanar exclusion')
  check(!crossing(floor,[[1,1,0],[1,2,1],[2,1,1]]),'point touch')
  let rejected=false
  try{scan({points,faces:[['X',0,1,2],['X',5,3,4]]})}catch{rejected=true}
  check(rejected,'duplicate ID')
}

export async function run(){
  controls()
  const rows=[]
  for(const mode of ['swap','rigid','lift']){
    const trace=[]
    for(let step=0;step<=40;step++){
      const mesh=pose(step,mode),pairs=scan(mesh),ids=Object.keys(pairs).sort()
      check(equal(ids,oracle(mesh)),mode+' independent axes '+step)
      const alt=shuffled(mesh,step)
      check(equal(ids,Object.keys(scan(alt)).sort())&&equal(ids,oracle(alt)),'rigid shuffled winding')
      const state=compare(pairs)
      if(mode==='rigid')check(equal(ids,['A–P','B–Q']),'rigid pose')
      if(mode==='lift')check(!state.added.length,'lift')
      trace.push(ids.join(' '))
    }
    for(let i=0;i<=40;i++){
      const k=(i*23+40)%41
      check(trace[k]===Object.keys(scan(pose(k,mode))).sort().join(' '),'scrub')
    }
    const end=compare(scan(pose(40,mode)))
    const hidden=trace.filter(id=>id.split(' ').length===2&&id!==trace[0]).length
    rows.push({mode,end,hidden,trace})
  }
  check(equal(rows[0].end,{total:2,kept:['A–P'],added:['C–R'],cleared:['B–Q']}),'swap')
  check(rows[2].end.total===1,'revision')
  return {poses:123,transformed:123,rows}
}

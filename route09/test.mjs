import evidence from './samples.mjs'

const round=n=>+n.toFixed(4)
function topology({edges}){
  const parents=new Map()
  const root=x=>{
    if(!parents.has(x))parents.set(x,x)
    return parents.get(x)===x?x:root(parents.get(x))
  }
  let cycles=0
  for(const [a,b] of edges){
    const x=root(a),y=root(b)
    if(x===y)cycles++
    else parents.set(x,y)
  }
  return {nodes:parents.size,edges:edges.length,cycles,components:new Set([...parents.keys()].map(root)).size}
}
export function run(){
  const {rows,graph,...meta}=evidence
  if(rows.length!==829||graph.length!==17||meta.maxTransform>1e-6||meta.maxSkinCheck>1e-9||
    rows.some((r,i)=>i&&r[0]<=rows[i-1][0]))throw Error('Invalid poses')
  const summary=i=>({
    frames:rows.filter(r=>r[i]>0).map(r=>r[0]),
    lengthMM:round(rows.reduce((sum,r)=>sum+r[i],0))
  })
  const graphs=graph.map(topology)
  const failures=rows.filter(r=>!r[4]||r[5].length||r[6].length||r[10]||r[11]!==8||r[12]!==8).map(r=>r[0])
  return {...meta,poses:rows.length,original:summary(1),split:summary(2),alternate:summary(3),
    alternatePairs:[...new Set(rows.flatMap(r=>r[7]))],failures,
    footLengthMM:[Math.min(...rows.map(r=>r[8])),Math.max(...rows.map(r=>r[8]))],
    maxInterfaceRadiusMM:Math.max(...rows.map(r=>r[9])),
    topology:{samples:graph.length,graphs:[...new Set(graphs.map(g=>JSON.stringify(g)))].map(s=>JSON.parse(s)),
      minTipToFootAxisMM:Math.min(...graph.map(g=>g.minTipMM)),edges:graph[0].edges}}
}

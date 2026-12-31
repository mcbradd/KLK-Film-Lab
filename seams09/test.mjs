const median=a=>{a.sort((x,y)=>x-y);return +((a[17]+a[18])/2).toFixed(2)}
export async function run(){
 const {rows,sha,chrome,size}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const wrap='guard' in rows[0], groups=[]
 for(const f of [101,298])for(const step of [.0625,1])for(const guard of wrap?[false,true]:[undefined]){
  const all=rows.filter(r=>r.f===f&&r.step===step&&r.guard===guard)
  const views=all.filter(r=>r.fit)
  if(all.length!==37||new Set(views.map(r=>[r.pitch,r.yaw].join())).size!==36)throw Error('Missing views')
  const metrics={}
  for(const k of ['held','actual','motion']){
   const pair=r=>wrap?r[k]:[r[k][1][0],r[k][0][0]]
   const deltas=views.map(pair).map(([a,b])=>100*(1-b/a))
   metrics[k]={directed:pair(all.find(r=>!r.fit)),medianReduction:median(deltas),min:+Math.min(...deltas).toFixed(2),max:+Math.max(...deltas).toFixed(2)}
  }
  if(wrap)metrics.maxRegionPercent=[0,1,2].map(i=>+Math.max(...all.flatMap(r=>r.regions.map(v=>v[i][0]*100/(v[i][1]||1)))).toFixed(3))
  else for(const k of ['repeat','match'])metrics[k]=Math.max(...all.flatMap(r=>r[k].map(v=>v[0])))
  groups.push({f,step,guard,...metrics})
 }
 return {sha,chrome,size,groups}
}

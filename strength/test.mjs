export async function run(){
 const {runs,sha256,blender}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 const summarize=({gain,rows})=>{
   if(rows.length!==37||rows.some(([f],i)=>f!==257.25+i/16))throw Error('Incomplete sampling')
   const count=i=>rows.filter(row=>row[i]>0).length
   return {gain,before:count(1),after:count(2),newBody:count(3),newHead:count(4),fewerHeadPairs:count(5)}
 }
 const series=runs.map(summarize)
 const total=k=>series.reduce((n,r)=>n+r[k],0)
 return {sha256,blender,series,poses:series.length*37,before:total('before'),after:total('after'),newHead:total('newHead')}
}

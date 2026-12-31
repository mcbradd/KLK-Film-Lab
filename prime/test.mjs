export async function run(){
 const {runs}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
 return runs.map(({poses,rows,ready,prep,timer})=>{
  const intervals=rows.slice(1).map((r,i)=>[r[0]-rows[i][0],r[1]])
  const v=intervals.map(r=>r[0]).sort((a,b)=>a-b)
  return {poses,ready,prep,timer,firstMS:rows[0][0]/1000,end:rows.at(-1)[1],
    openingMS:(rows[0][0]/1000+prep),p95:v[Math.ceil(.95*v.length)-1]/1000,
    max:v.at(-1)/1000,over50:intervals.filter(r=>r[0]>50000).map(([us,frame])=>({ms:us/1000,frame}))}
 })
}

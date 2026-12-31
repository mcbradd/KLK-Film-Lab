export async function run(){
 const read=async file=>(await fetch(new URL(file,import.meta.url))).json()
 const [wide,single]=await Promise.all(['wide.json','trace.json'].map(read))
 if(wide.master!==single.master||single.rows.length!==194||wide.rows.length!==194)throw Error('Different masters or windows')
 const report=({rows})=>{
   rows.forEach(([f,n],i)=>{
     if(f!==(i<97?71:256)+i%97/16||n!==single.rows[i][1])throw Error('Unmatched sample')
   })
   const near=rows.slice(97)
   return {at74:rows[48][2],at259:rows[145][2],affectedBefore:near.filter(r=>r[1]).length,
    affectedAfter:near.filter(r=>r[2]).length,newBodySamples:rows.filter(r=>r[3]).length,
    newHeadSamples:rows.filter(r=>r[4]).length,removedHeadSamples:rows.filter(r=>r[5]).length}
 }
 return {master:single.master,samples:single.rows.length,wide:report(wide),single:report(single)}
}

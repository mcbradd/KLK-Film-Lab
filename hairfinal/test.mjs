export async function run(){
 const rows=await fetch(new URL('./browser.json',import.meta.url)).then(r=>r.json())
 if(rows.length!==24)throw Error('Missing views')
 return {views:rows.length,outside:rows.reduce((n,r)=>n+r.B.outside,0),
  peak:Math.max(...rows.map(r=>r.B.peak)),samples:rows.filter(r=>[49,285].includes(r.frame))}
}

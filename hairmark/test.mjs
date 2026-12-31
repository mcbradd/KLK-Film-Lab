export async function run(){
 const t=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
 return Object.fromEntries(Object.entries(t).map(([name,r])=>{
   if(r.boundaryEdges!==4||r.covered!==r.markPixels)throw Error('Boundary mismatch')
   return [name,{...r,farPct:100*r.far/r.markPixels,preferredDiagonalDeg:Math.min(...r.diagonalAnglesDeg)}]
 }))
}

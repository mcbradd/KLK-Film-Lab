export async function run(){
 const load=async n=>(await fetch(new URL(n,import.meta.url))).json()
 const [{rows},browser]=await Promise.all([load('trace.json'),load('browser.json')])
 const total=list=>list.reduce((a,b)=>a+b,0)
 const maps=rows.map(r=>{
  const b=browser.rows.find(x=>x.id===r.image)
  if(b.mips.length!==13||r.levels!==13||b.mips.some((m,i)=>m.bytes!==r.mips[i]))throw Error('Mipmap mismatch')
  return {image:r.image,jpeg:r.jpeg,ktx2:r.ktx2,loadMS:b.loadMS,angle:r.angle,
    rgbaBytes:total(r.mips.map((_,i)=>4*(4096>>i)**2)),bc7Bytes:total(r.mips),
    identicalLevels:b.mips.filter(m=>m.matches).length,differentPixels:total(b.mips.map(m=>m.different))}
 })
 const sum=k=>total(maps.map(m=>m[k]))
 return {maps,jpeg:sum('jpeg'),ktx2:sum('ktx2'),rgbaBytes:sum('rgbaBytes'),bc7Bytes:sum('bc7Bytes'),
   identicalLevels:sum('identicalLevels'),differentPixels:sum('differentPixels'),pixels:maps.length*13*128**2,
   p99Worst:Math.max(...maps.map(m=>m.angle.p99)),over5:total(maps.map(m=>m.angle.over5))}
}

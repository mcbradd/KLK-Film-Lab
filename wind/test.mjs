export async function run(){
 const {rows,errors,build}=await (await fetch(new URL('./result.json',import.meta.url))).json()
 if(errors.length||rows.length!==24)throw Error('Incomplete wind capture')
 return {build,conditions:rows.length,channels:Object.fromEntries(['hair','scarf','pleats','restored'].map(k=>[k,{
  changed:rows.filter(r=>r[k][0]).length,peakPixels:Math.max(...rows.map(r=>r[k][0])),peakChannelDelta:Math.max(...rows.map(r=>r[k][1]))
 }]))}
}

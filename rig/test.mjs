import data from './data.json' with {type:'json'}
export function run(){
 const lead=data.at(-1).skins[0]
 return data.map(({file,skins:[names],clips})=>({file,clips,count:names.length,duplicates:names.length-new Set(names).size,missing:names.filter(n=>!lead.includes(n)),indexMismatch:names.filter((n,i)=>n!==lead[i]).length}))
}

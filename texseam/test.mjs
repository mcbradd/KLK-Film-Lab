import samples from './samples.mjs'
export function run(){
 const {rows,mips,affected,changed,maxChannel,patches}=samples
 if(rows.length!==8||mips.length!==4||changed!==208||maxChannel!==18||affected.length!==8)throw Error('Input grid')
 const bytes=patches.reduce((n,r)=>n+r[4],0)
 if(bytes!==1056||patches.some(r=>r[2]*r[3]*4!==r[4]))throw Error('Tile dimensions')
 const frame285=rows.find(r=>r[0]===285)
 return {rows,mips,affected,changed,maxChannel,patches,bytes,frame285}
}

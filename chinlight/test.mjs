import data from './samples.mjs'
export function run(){
 const {rows,tangent,poses,locations,pairs,maxTintDelta}=data
 if(poses!==1441||locations!==51||maxTintDelta!==0||rows.length!==3||rows.some(r=>r.opposed))throw Error('Unexpected measurements')
 if(rows[1].changed!==80||rows[2].changed!==42||rows.slice(1).some(r=>r.seamMax>1e-4))throw Error('Normal correction')
 return {poses,locations,pairs,maxTintDelta,rows,tangent}
}

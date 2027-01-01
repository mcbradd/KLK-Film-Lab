import {sections} from '../padseam/motion.mjs'

export const last=48, precision=[4,8,12,16]
export const views={front:[0,0],oblique:[32,17],back:[180,0]}
const base=sections(24)
const f=Math.fround
// Start from the same closed Y. Bend every copy of a contact point by
// the same amount. The source and decoded endpoints are stored in Float32.
function sculpt(frame){
  const phase=frame*Math.PI/24
  return base.map(strip=>strip.map(([x,a,b])=>{
    const dy=4.8*Math.sin(phase+x*.06)+.055*x*Math.cos(phase)
    return [x,f(a+dy),f(b+dy)]
  }))
}
const keys=Array.from({length:last},(_,i)=>sculpt(i))
function bounds(rows){
  const points=rows.flat()
  return [Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[2]))]
}
export const local=base.map((_,j)=>bounds(keys.map(key=>key[j])))
export const shared=[Math.min(...local.map(r=>r[0])),Math.max(...local.map(r=>r[1]))]
// Encode each boundary height once, using fixed bounds across the clip.
function encode(rows,[low,high],bits){
  const levels=2**bits-1
  const code=y=>Math.round((y-low)*levels/(high-low))
  const ArrayType=bits<=8?Uint8Array:Uint16Array
  const codes=rows.map(strip=>ArrayType.from(strip.flatMap(([,a,b])=>[code(a),code(b)])))
  return (key,j,k)=>f(low+codes[key][2*j+k-1]*(high-low)/levels)
}
const cache=new Map()
export function pose(frame,bits=0,common=false){
  const tag=bits+'-'+common
  if(!cache.has(tag)) cache.set(tag,base.map((_,j)=>
    bits?encode(keys.map(p=>p[j]),common?shared:local[j],bits):(i,col,k)=>keys[i][j][col][k]))
  const codecs=cache.get(tag)
  const key=Math.floor(frame), t=frame-key
  return base.map((strip,j)=>strip.map(([x],column)=>{
    const read=codecs[j]
    const value=k=>f((1-t)*read(key%last,column,k)+t*read((key+1)%last,column,k))
    return [x,value(1),value(2)]
  }))
}
// Each one-millimetre interval is linear. Scan both sides of the fork
// independently in case the lower pads disagree at the center.
export function trace([cap,left,right]){
  const branches=[left.slice(-37),right.slice(0,37)].map(strip=>
    strip.map(([x,,y])=>({x,lower:y,upper:cap[x+42][1],delta:cap[x+42][1]-y})))
  const points=branches.flat()
  return {branches,gap:Math.max(0,...points.map(p=>p.delta)),
    overlap:Math.max(0,...points.map(p=>-p.delta))}
}

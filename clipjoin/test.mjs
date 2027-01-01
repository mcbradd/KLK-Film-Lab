export const span=8, clips=6, end=clips*span, width=65*2*3
export const decodedBytes=(span+1)*width*2
export const clipAt=t=>Math.min(clips-1,Math.floor(t/span))

// Synthetic ribbon, 65 cross sections with two vertices each. Units are 0.1 mm.
export function key(frame){
  const out=new Int16Array(width)
  for(let i=0;i<65;i++){
    const u=i/64, phase=u*7-frame*Math.PI/12, twist=phase*.7+u*2
    for(let edge=0;edge<2;edge++){
      const s=(edge*2-1)*95, j=6*i+edge*3
      out[j]=Math.round(1350*(u-.5))
      out[j+1]=Math.round(282*Math.sin(phase)+s*Math.cos(twist))
      out[j+2]=Math.round(150*Math.cos(phase)+s*Math.sin(twist))
    }
  }
  return out
}

// Independent little-endian XYZ anchor followed by signed byte deltas.
export function pack(index,guard=true){
  const rows=span+Number(guard || index===clips-1)
  const bytes=new ArrayBuffer((rows+1)*width)
  const header=new DataView(bytes), delta=new Int8Array(bytes,width*2)
  let prior=key(index*span)
  for(let j=0;j<width;j++) header.setInt16(j*2,prior[j],true)
  for(let row=1;row<rows;row++){
    const next=key(index*span+row)
    for(let j=0;j<width;j++){
      const d=next[j]-prior[j]
      if(d< -128 || d>127) throw Error('Delta requires a wider field')
      delta[(row-1)*width+j]=d
    }
    prior=next
  }
  return bytes
}

export function decode(bytes,output=new ArrayBuffer((bytes.byteLength-width)*2)){
  if(output.byteLength!==(bytes.byteLength-width)*2) throw Error('Wrong decode buffer length')
  const header=new DataView(bytes), delta=new Int8Array(bytes,width*2)
  const values=new Int16Array(output)
  for(let j=0;j<width;j++) values[j]=header.getInt16(j*2,true)
  for(let j=0;j<delta.length;j++) values[j+width]=values[j]+delta[j]
  return values
}

export function sample(values,local){
  if(local<0 || local>span || !Number.isFinite(local)) throw Error('Outside clip')
  const last=values.length/width-1
  const left=Math.min(Math.floor(local),last), right=Math.min(left+1,last)
  const pose=new Float32Array(width)
  for(let j=0;j<width;j++){
    const a=values[left*width+j], b=values[right*width+j]
    pose[j]=a+(b-a)*(local-left)
  }
  return pose
}

// Independent reference uses the absolute playhead and adjacent original keys.
export function compare(pose,t) {
  const a=key(Math.floor(t)), b=key(Math.ceil(t)), s=t-Math.floor(t)
  let peak=0
  for(let j=0;j<width;j+=3){
    let squared=0
    for(let k=j;k<j+3;k++){
      const d=pose[k]-Math.fround((1-s)*a[k]+s*b[k])
      squared+=d*d
    }
    peak=Math.max(peak,Math.sqrt(squared))
  }
  return peak/10
}

export function run(){
  const trials=[false,true].map(guard=>{
    const packed=Array.from({length:clips},(_,i)=>pack(i,guard))
    const data=packed.map(b=>decode(b))
    let misses=0, peak=0, samples=0
    for(let i=0;i<=end*16;i++){
      // 769 ticks, visited out of order. Include every join and the last key.
      const t=(i*113%(end*16+1))/16, index=clipAt(t)
      const error=compare(sample(data[index],t-index*span),t)
      if(error>0) misses++
      peak=Math.max(peak,error)
      samples++
    }
    return {guard,samples,misses,peakMM:+peak.toFixed(6),packedBytes:packed.reduce((n,b)=>n+b.byteLength,0)}
  })
  return {trials,sourceBytes:2*(end+1)*width,decodedBytes,vertices:width/3,clips,span}
}

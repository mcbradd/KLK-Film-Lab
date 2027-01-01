// Signed differences between Float32 bit patterns. No arithmetic on the
// floats until both requested rows have been reconstructed.
function width(delta){
  if(delta>=-128 && delta<128)return 1
  if(delta>=-32768 && delta<32768)return 2
  if(delta>=-8388608 && delta<8388608)return 3
  return 4
}

export function pack(rows,block){
  const words=rows[0].length
  const header=Math.ceil(words/4)
  const offsets=new Uint32Array(rows.length+1)
  const source=rows.map(row=>new Int32Array(row.buffer,row.byteOffset,row.length))
  for(let k=0;k<rows.length;k++){
    if(source[k].length!==words)throw Error('Row size')
    const anchor=source[k-k%block]
    let size=4*words
    if(k%block){
      size=header
      for(let i=0;i<words;i++)size+=width((source[k][i]-anchor[i])|0)
    }
    offsets[k+1]=offsets[k]+size
  }
  const bytes=new Uint8Array(offsets.at(-1))
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  for(let k=0;k<rows.length;k++){
    const anchor=source[k-k%block]
    let at=offsets[k]
    if(k%block===0){
      for(let i=0;i<words;i++,at+=4)view.setInt32(at,anchor[i],true)
    }else{
      at+=header
      for(let i=0;i<words;i++){
        const delta=(source[k][i]-anchor[i])|0
        const n=width(delta)
        bytes[offsets[k]+(i>>2)]|=(n-1)<<((i&3)*2)
        for(let j=0;j<n;j++)bytes[at++]=delta>>>(j*8)
      }
    }
    if(at!==offsets[k+1])throw Error('Packed size')
  }
  return {bytes,offsets,block,words,header}
}

export function reader(track){
  const {bytes,offsets,block,words,header}=track
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const slots=[new Float32Array(words),new Float32Array(words)]
  const bits=slots.map(slot=>new Int32Array(slot.buffer))
  const keys=[-1,-1]
  const stats={bytes:0,rows:0}
  function key(k){
    const slot=k&1
    if(keys[slot]===k)return slots[slot]
    const start=offsets[k],anchor=offsets[k-k%block]
    const output=bits[slot]
    stats.rows++
    stats.bytes+=offsets[k+1]-start
    if(k%block===0){
      for(let i=0;i<words;i++)output[i]=view.getInt32(start+4*i,true)
    }else{
      stats.bytes+=4*words
      let at=start+header
      for(let i=0;i<words;i++){
        const n=1+((bytes[start+(i>>2)]>>>((i&3)*2))&3)
        let delta=0
        for(let j=0;j<n;j++)delta|=bytes[at++]<<(8*j)
        const shift=32-n*8
        output[i]=view.getInt32(anchor+4*i,true)+((delta<<shift)>>shift)
      }
      if(at!==offsets[k+1])throw Error('Row boundary')
    }
    keys[slot]=k
    return slots[slot]
  }
  return {key,stats,slotBytes:slots[0].byteLength*2}
}

export function sample(key,frame,out){
  const low=Math.floor(frame),u=frame-low
  const a=key(low)
  if(!u){out.set(a);return}
  const b=key(low+1)
  for(let i=0;i<out.length;i++)out[i]=a[i]+(b[i]-a[i])*u
}

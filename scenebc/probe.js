(() => {
const g=WebGL2RenderingContext.prototype
const blocks=new WeakMap()
window.bc7Texture=(bitmap,CompressedTexture,format)=>{
 const source=metadata.get(bitmap)
 if(!source||!window.normalHashes.includes(source.sha))return null
 const id=[0,3,6][window.normalHashes.indexOf(source.sha)]
 const mips=[]
 for(const node of document.querySelectorAll('script[data-bc7="'+id+'"]')){
  const level=Number(node.dataset.level)
  const raw=atob(node.textContent)
  const data=Uint8Array.from(raw,c=>c.charCodeAt(0))
  const side=4096>>level
  const rec={id,level,bytes:data.byteLength,source}
  blocks.set(data,rec)
  jobs.push(crypto.subtle.digest('SHA-256',data).then(h=>rec.sha=[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')))
  mips[level]={data,width:side,height:side}
 }
 if(mips.length!==13||format!==36492)throw Error('Missing BC7 levels or unsupported format')
 bitmap.close()
 return new CompressedTexture(mips,4096,4096,format)
}
const ids=new WeakMap(),data=new Map(),metadata=new WeakMap(),byURL=new Map(),jobs=[]
let seq=0,step='load'
function hook(obj,key,wrapper){const fn=obj[key];obj[key]=function(...args){return wrapper.call(this,fn,args)}}
hook(URL,'createObjectURL',function(fn,args){
 const url=fn.apply(this,args),blob=args[0]
 if(blob.type.startsWith('image/')){
  const rec={bytes:blob.size,type:blob.type}
  byURL.set(url,rec);metadata.set(blob,rec)
  jobs.push(blob.arrayBuffer().then(b=>crypto.subtle.digest('SHA-256',b)).then(h=>rec.sha=[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')))
 }
 return url
})
hook(window,'createImageBitmap',function(fn,args){
 let src=args[0],rec=metadata.get(src)||byURL.get(src.src)
 if(!rec&&src instanceof Blob){
  rec={bytes:src.size,type:src.type}
  jobs.push(src.arrayBuffer().then(b=>crypto.subtle.digest('SHA-256',b)).then(h=>rec.sha=[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')))
 }
 return fn.apply(this,args).then(async bitmap=>{
  if(rec&&(window.scaleTrial||window.bc7Trial)&&src instanceof Blob&&bitmap.width===4096&&bitmap.height===4096){
   await Promise.all(jobs)
   if(window.scaleTrial&&window.normalHashes.includes(rec.sha)){
    const t0=performance.now()
    const canvas=new OffscreenCanvas(bitmap.width,bitmap.height)
    const context=canvas.getContext('2d',{willReadFrequently:true})
    context.drawImage(bitmap,0,0)
    const pixels=context.getImageData(0,0,bitmap.width,bitmap.height)
    const rgba=halfNormals(pixels.data,bitmap.width,bitmap.height)
    const half=new OffscreenCanvas(bitmap.width/2,bitmap.height/2)
    half.getContext('2d',{willReadFrequently:true}).putImageData(new ImageData(rgba,half.width,half.height),0,0)
    const reduced=await fn.call(window,half,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
    bitmap.close()
    canvas.width=canvas.height=1
    rec.resizeMS=performance.now()-t0
    metadata.set(reduced,rec)
    return reduced
   }
  }
  if(rec)metadata.set(bitmap,rec)
  return bitmap
 })
})
function current(gl,t){
 const tex=gl.getParameter(t===gl.TEXTURE_2D?gl.TEXTURE_BINDING_2D:gl.TEXTURE_BINDING_CUBE_MAP)
 if(!tex)return
 if(!ids.has(tex)){
  ids.set(tex,++seq)
  data.set(seq,{id:seq,step,levels:{},uses:[],formats:[]})
 }
 return data.get(ids.get(tex))
}
function level(row,n,w,h,fmt){
 row.levels[n]=[w,h,fmt]
 if(!row.formats.includes(fmt))row.formats.push(fmt)
}
function source(row,src){
 const info=metadata.get(src)||byURL.get(src?.src)
 if(info)row.source=info
 if(src?.width)row.kind=src.constructor.name
}
hook(g,'texStorage2D',function(fn,a){
 let result=fn.apply(this,a),r=current(this,a[0])
 if(r){r.storage='immutable';for(let i=0;i<a[1];i++)level(r,i,Math.max(1,a[3]>>i),Math.max(1,a[4]>>i),a[2])}
 return result
})
hook(g,'texImage2D',function(fn,a){
 let result=fn.apply(this,a),r=current(this,a[0])
 if(r){r.storage='mutable';let src=a.length===6?a[5]:a[8];level(r,a[1],a.length===6?src.width:a[3],a.length===6?src.height:a[4],a[2]);source(r,src)}
 return result
})
hook(g,'texSubImage2D',function(fn,a){
 let result=fn.apply(this,a),r=current(this,a[0]);if(r)source(r,a.length===7?a[6]:a[8]);return result
})
for(const key of ['compressedTexSubImage2D','compressedTexImage2D']){
 hook(g,key,function(fn,a){
  const result=fn.apply(this,a)
  const row=current(this,a[0])
  const sub=key==='compressedTexSubImage2D'
  const record=blocks.get(a[sub?7:6])
  if(record&&row){
   if(!row.compressed)row.compressed=[]
   row.source=record.source
   row.compressed.push({method:key,format:a[sub?6:2],level:a[1],width:a[sub?4:3],height:a[sub?5:4],record})
   if(!sub)level(row,a[1],a[3],a[4],a[2])
  }
  return result
 })
}
hook(g,'generateMipmap',function(fn,a){
 let result=fn.apply(this,a),r=current(this,a[0])
 if(r?.levels[0]){
  const [w,h,f]=r.levels[0];r.mips=true
  for(let i=1;i<=Math.floor(Math.log2(Math.max(w,h)));i++)level(r,i,Math.max(1,w>>i),Math.max(1,h>>i),f)
 }
 return result
})
hook(g,'deleteTexture',function(fn,a){
 const row=data.get(ids.get(a[0]));if(row)row.deleted=step
 return fn.apply(this,a)
})
hook(g,'bindTexture',function(fn,a){
 const result=fn.apply(this,a)
 if(a[1]&&a[0]===this.TEXTURE_2D){
  const row=current(this,a[0]);if(row&&!row.uses.includes(step))row.uses.push(step)
 }
 return result
})
window.mapProbe={phase:s=>step=s,collect:async()=>{await Promise.all(jobs);return [...data.values()]}}
})()

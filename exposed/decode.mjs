import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
const [asset,decoder]=process.argv.slice(2)
const {MeshoptDecoder:m}=await import(pathToFileURL(decoder))
await m.ready
const raw=fs.readFileSync(asset)
const size=raw.readUInt32LE(12)
const doc=JSON.parse(raw.subarray(20,20+size))
for(const [i,v] of doc.bufferViews.entries()){
  const ext=v.extensions?.EXT_meshopt_compression
  if(!ext)continue
  const input=raw.subarray(28+size+ext.byteOffset,28+size+ext.byteOffset+ext.byteLength)
  const decoded=new Uint8Array(ext.count*ext.byteStride)
  m.decodeGltfBuffer(decoded,ext.count,ext.byteStride,input,ext.mode,ext.filter)
  fs.writeFileSync('view-'+i+'.bin',decoded)
}

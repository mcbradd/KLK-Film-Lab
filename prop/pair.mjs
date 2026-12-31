import fs from 'node:fs'
import {createHash} from 'node:crypto'
import * as T from 'file:///C:/Projects/Bradd_VFX_Pages/studies/realtime/vendor/three.module.js'
import {GLTFLoader} from 'file:///C:/Projects/Bradd_VFX_Pages/studies/lab/vendor/GLTFLoader.js'
import {couple} from './couple.mjs'
const loader=new GLTFLoader().register(()=>({name:'geometry-only',loadTexture:()=>Promise.resolve(new T.Texture())}))
const read=async path=>{
 const b=fs.readFileSync(path)
 return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const actor=await read(process.argv[2]),blade=await read(process.argv[3])
const evaluate=couple(T,actor,blade),fingers=[]
actor.scene.traverse(o=>{if(o.isBone&&/RightHand(?:Middle|Ring)[14]$/i.test(o.name.replace(/[^a-z0-9]/ig,'')))fingers.push(o)})
if(fingers.length!==4)throw Error('Finger mapping')
const temp=new T.Vector3(),prop=blade.scene.getObjectByName('BladeCarrier')
function test(f){
 evaluate(f)
 const palm=fingers.reduce((s,o)=>s.add(o.getWorldPosition(temp)),new T.Vector3()).multiplyScalar(.25)
 const grip=temp.set(0,.126,0).applyMatrix4(prop.matrixWorld)
 return +(palm.distanceTo(grip)*1000).toFixed(6)
}
const rows=Array.from({length:53*64},(_,i)=>test(15+i/64))
const reverse=[360,68,67,65,64.5,15,17,40,30,16,15].map(f=>{
 const gap=test(f)
 let alpha
 blade.scene.traverse(o=>{if(o.isMesh)alpha=o.material.opacity})
 return [f,blade.scene.visible,alpha,f>=68?null:gap]
})
const a=new URL('pair.json',import.meta.url)
fs.writeFileSync(a,JSON.stringify({actor:createHash('sha256').update(fs.readFileSync(process.argv[2])).digest('hex'),rows,reverse}))
console.log(Math.max(...rows),reverse)

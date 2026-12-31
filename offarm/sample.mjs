import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=process.env.FILM_ROOT
if(!root)throw Error('Set FILM_ROOT')
const vendor=process.env.THREE_VENDOR
if(!vendor)throw Error('Set THREE_VENDOR to the local studies folder containing realtime and lab')
const T=await import(pathToFileURL(resolve(vendor,'realtime/vendor/three.module.js')))
const loaderURL=pathToFileURL(resolve(vendor,'lab/vendor/GLTFLoader.js')).href
if(T.REVISION!=='188')throw Error('Expected Three.js r188')
import {createHash} from 'node:crypto'
const html=readFileSync(resolve(root,'Senketsu-09.html'),'utf8')
const assets=Object.fromEntries(['film','wings','motion','framing','blade','mount','rest'].map(name=>[name,Buffer.from(html.match(new RegExp('data-resource="'+name+'">([^<]+)'))[1],'base64')]))
const sha=b=>createHash('sha256').update(b).digest('hex')
console.log(T.REVISION,sha(assets.film),sha(assets.wings))
const source=readFileSync(resolve(root,process.env.FILM_SOURCE+'/film.js'),'utf8')
const hashes={actorSHA:sha(assets.film),wingSHA:sha(assets.wings),sourceSHA:sha(source)}
if(hashes.actorSHA!=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'||
   hashes.wingSHA!=='a87c44bf13669a20513d525e5a77050a57a1d3110448f83a494c9f60fd5f89b8'||
   hashes.sourceSHA!=='1f77344cdb3205e4ee753cfb0f4432d9b614e74c7ce143d7d679cf5274773955')
  throw Error('Unexpected revision 09 inputs')
assets.film=readFileSync(process.env.TRIAL_GLB)
const stageSource=readFileSync(resolve(root,process.env.FILM_SOURCE+'/stage/stage.js'),'utf8')
const bladeSource=readFileSync(resolve(root,process.env.FILM_SOURCE+'/blade/mount.js'),'utf8')
const lightSource=readFileSync(resolve(root,process.env.FILM_SOURCE+'/portrait-light.js'),'utf8')
const actorModule=[stageSource,bladeSource,lightSource,source.slice(source.indexOf('export async'))].join('\n')
  .replace('const loader=new GLTFLoader()', 'const loader=new GLTFLoader().register(()=>({name:"geometry-only",loadTexture:()=>Promise.resolve(new T.Texture())}))')
const {createFilm}=await import('data:text/javascript;base64,'+Buffer.from('import {GLTFLoader} from "'+loaderURL+'"\n'+actorModule).toString('base64'))



const sampler=readFileSync('sample.js','utf8')
const code=sampler.slice(sampler.indexOf('const encode='))
 .replace("if(!im)throw Error('missing image')","if(!im)return -1")
 .replace('    return row;','    if(row.morphPatch){\n      row.patch=obj.userData.offlineMorphIds.map((i,j)=>row.morphPatch.slice(j*4,j*4+4));\n      row.reference=obj.userData.offlineMorphIds.map(i=>obj.getVertexPosition(i,new T.Vector3()).applyMatrix4(obj.matrixWorld).toArray());\n      row.weights=obj.morphTargetInfluences;\n    }\n    return row;')
const frames=[299],orbit=0;
let state;
function send(v){
 if(v.shader){state=v;return}
 const i=v.rows.findIndex(r=>r?.patch);
 if(i<0)throw Error('No active target');
 writeFileSync('sample.json',JSON.stringify({row:v.rows[i],draw:state.shader[i],common:v.common,frame:v.frame}));
}
await new Function('T','createFilm','assets','frames','orbit','send',code.replace('run().catch','return run().catch'))(T,createFilm,assets,frames,orbit,send)

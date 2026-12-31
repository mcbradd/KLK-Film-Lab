const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const esbuild=require(process.env.ESBUILD_MODULE||'esbuild')
const work=process.env.MARK_WORK
const root=process.env.FILM_ROOT
const vendor=process.env.THREE_VENDOR
if(!work||!root||!vendor)throw Error('Set MARK_WORK, FILM_ROOT and THREE_VENDOR')
const source=path.resolve(root,'.dcc/movie/r09')
const assets=fs.readFileSync(path.resolve(root,'Senketsu-09.html'),'utf8')
const read=file=>fs.readFileSync(path.join(source,file),'utf8')
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
const viewer=read('viewer/viewer.js')
if(sha(assets)!=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a')throw Error('Unexpected revision 09 viewer')
if(sha(fs.readFileSync(path.resolve(work,'contacts.json')))!=='12f396d48d793e5590813181b6d001b9c8d30d03fb35bf9a4ffe774a8392d95c')throw Error('Contact table mismatch')
let script=viewer.replace("import * as THREE from 'three'",`import * as THREE from 'three'
import {createMarks} from '${path.join(__dirname,'marks.mjs').replaceAll('\\','/')}'
import contacts from '${path.resolve(work,'contacts.json').replaceAll('\\','/')}'
let markSetup,low=false
`)
script=script.replace('  film.afterCamera?.(f,',`  if(low){
    camera.position.set(1.3,.12,1.7)
    camera.up.set(0,1,0)
    camera.lookAt(0,.12,0)
    camera.fov=35
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  if(markSetup)markSetup.update(f,result.info.costume)
  film.afterCamera?.(f,`)
script=script.replace('  baseCam.copy(camera)',`  markSetup=createMarks(THREE,scene,contacts)
  baseCam.copy(camera)`)
script=script.replace('window.klk={ready:null,',`window.klk={ready:null,
  contact(mode='baseline',probe=false){
    markSetup.setMode(mode)
    low=!!probe
    compose()
    return {mode,low}
  },
  contactStatus(){return {mode:markSetup.mode,low,marks:markSetup.marks.map(({mesh,material})=>({
    visible:mesh.visible,position:mesh.position.toArray(),strength:material.uniforms.strength.value
  }))}},
  `)
script=script.replace('film?.dispose?.();renderer?.dispose()','markSetup?.dispose();film?.dispose?.();renderer?.dispose()')
if(!script.includes('markSetup.update')||!script.includes('contactStatus()'))throw Error('Missing hooks')
const built=esbuild.buildSync({stdin:{contents:script,resolveDir:path.join(source,'viewer'),sourcefile:'viewer.js'},
  alias:{three:path.join(vendor,'realtime/vendor/three.module.js').replaceAll('\\','/'),
    'three/examples/jsm/loaders/GLTFLoader.js':path.join(vendor,'lab/vendor/GLTFLoader.js').replaceAll('\\','/')},
  bundle:true,format:'iife',target:'es2022',write:false,minify:true,platform:'browser',legalComments:'inline'})
const js=built.outputFiles[0].text
const start=assets.indexOf('<script>',assets.indexOf('data-resource="rest"'))
const end=assets.indexOf('</script>',start)
if(start<0||end<start||!assets.slice(start,end).includes('window.klk='))throw Error('Invalid source script')
const output=assets.slice(0,start)+'<script>'+js.replace(/<\/script/ig,'<\\/script')+assets.slice(end)
fs.writeFileSync(path.resolve(work,'Senketsu-09-marks.html'),output)
const hashes={original:sha(assets),variant:sha(output),script:sha(js),table:sha(fs.readFileSync(path.resolve(work,'contacts.json')))}
fs.writeFileSync(path.resolve(work,'build.json'),JSON.stringify(hashes,null,2))
console.log(hashes)

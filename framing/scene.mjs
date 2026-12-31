import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const root=process.env.FILM_ROOT, vendor=process.env.THREE_VENDOR
const T=await import(pathToFileURL(resolve(vendor,'realtime/vendor/three.module.js')))
const loader=pathToFileURL(resolve(vendor,'lab/vendor/GLTFLoader.js')).href
const sha=x=>createHash('sha256').update(x).digest('hex')
const film=readFileSync(resolve(root,'Senketsu-09.html'))
if(sha(film)!=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'||T.REVISION!=='188')throw Error('Wrong build')
const html=film.toString()
const assets=Object.fromEntries(['film','wings','motion','framing','blade','mount','rest'].map(k=>[k,Buffer.from(html.split('data-resource="'+k+'">')[1].split('<')[0],'base64')]))
const source=readFileSync(resolve(root,'.dcc/movie/r09/film.js'),'utf8')
const mount=readFileSync(resolve(root,'.dcc/movie/r09/blade/mount.js'),'utf8')
const script='import {GLTFLoader} from "'+loader+'"\n'+mount+'\n'+source.slice(source.indexOf('export async'))
 .replace('const loader=new GLTFLoader()', 'const loader=new GLTFLoader().register(()=>({name:"geometry-only",loadTexture:()=>Promise.resolve(new T.Texture())}))')
 .replace('const stage=makeStage(T,scene)', 'const stage={root:new T.Group()}')
const {createFilm}=await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64'))
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,16/9,.02,80)
const actor=await createFilm({THREE:T,scene,camera,assets})

export {actor,scene,camera,sha,film,source,mount,T}

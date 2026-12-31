import fs from 'node:fs'
import {paths} from './paths.js'
const data=Object.fromEntries(paths.flatMap(p=>p.ids).map(id=>[id,JSON.parse(fs.readFileSync(new URL(id+'/study.json',import.meta.url),'utf8'))]))
fs.writeFileSync(new URL('catalog.json',import.meta.url),JSON.stringify(data)+'\n')

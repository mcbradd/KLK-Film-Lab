import {readFileSync,writeFileSync} from 'node:fs'
const motion=JSON.parse(readFileSync(process.argv[2]))
const events=[]
for(const {f,leftFoot,rightFoot} of motion.frames){
 for(const [k,foot] of [['leftFoot',leftFoot],['rightFoot',rightFoot]]){
 if(!foot[2]&&(!f||motion.frames[f-1][k][2]>0))events.push([f,k,...foot.slice(0,2)])
 }
}
writeFileSync(new URL('input.mjs',import.meta.url),'export default '+JSON.stringify(events)+'\n')

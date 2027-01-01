import * as T from '../vendor/three.js'
import {model} from './model.mjs'

const round=x=>Number(x.toFixed(4))
export function run(){
  const subject=model(new T.Scene())
  const trials=[]
  for(const angle of [90,120]){
    for(const segments of [1,2,3,4,6,12]){
      let minimum=100, radius=100, halfway
      for(let i=0;i<=120;i++){
        const measured=subject.update(angle,segments,i/120)
        const f=(i*segments/120)%1
        const expected=100*(1-4*f*(1-f)*Math.sin(angle*Math.PI/360/segments)**2)
        if(Math.abs(measured.volume-expected)>=.0001) throw Error('Volume mismatch')
        if(Math.abs(measured.radius-Math.sqrt(100*expected))>=.0001) throw Error('Radius mismatch')
        minimum=Math.min(minimum,measured.volume)
        radius=Math.min(radius,measured.radius)
        if(i===60) halfway=round(measured.volume)
      }
      trials.push({angle,segments,halfway,minimum:round(minimum),radius:round(radius)})
    }
  }
  return {samples:121,trials}
}
if(typeof process!=='undefined' && (process.argv[1]?.endsWith('fingertip/test.mjs') || process.argv[1]?.endsWith('fingertip\\test.mjs'))) console.log(JSON.stringify(run(),null,2))

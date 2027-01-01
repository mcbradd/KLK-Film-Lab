import {makeTrack,methods,spins,width,widthAt,travelAt,stations,across} from './motion.mjs'

const round=value=>Number(value.toFixed(4))
const degrees=180/Math.PI
function check(condition,message){if(!condition)throw Error(message)}

export function run(){
  const poses=241
  const data=new Float32Array((stations+1)*(across+1)*3)
  const reference=data.slice()
  const trials=[]
  for(const spin of spins){
    const track=makeTrack(spin)
    const measures=[]
    for(const method of methods){
      let minimum=Infinity,midpoint,travel=0,old,collapsed=false,maxError=0,maxHeading=0,otherMin=Infinity
      for(let i=0;i<poses;i++){
        const t=i/(poses-1)
        track.sample(t,method,data)
        track.sample(t,'Local',reference)
        const w=100*widthAt(data)/width
        minimum=Math.min(minimum,w)
        if(i===120)midpoint=w
        for(let k=0;k<data.length;k+=3){
          const error=Math.hypot(data[k]-reference[k],data[k+1]-reference[k+1],data[k+2]-reference[k+2])
          maxError=Math.max(maxError,error)
        }
        if(w<.0001)collapsed=true
        for(let s=0;s<=stations;s++)otherMin=Math.min(otherMin,100*widthAt(data,s)/width)
        const angle=travelAt(data)
        const delta=angle-travelAt(reference)
        maxHeading=Math.max(maxHeading,Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))*degrees))
        if(i)travel+=Math.atan2(Math.sin(angle-old),Math.cos(angle-old))
        old=angle
      }
      const signed=collapsed?null:round(travel*degrees)
      if(method==='Local')check(Math.abs(minimum-100)<.0001,'Local width')
      if(method==='Adaptive')check(minimum>96.5,'Adaptive width')
      if(method!=='Chord')check(signed===spin,'Lost travel')
      if(method==='Chord')check(Math.abs(midpoint-100*Math.abs(Math.cos(spin*Math.PI/360)))<.0001,'Chord width')
      if(method==='Chord')check(signed===[90,120,null,-120,0][spins.indexOf(spin)],'Chord travel')
      measures.push({method,midpoint:round(midpoint),minimum:round(minimum),minAnyStation:round(otherMin),signedTravel:signed,maxHeadingError:collapsed?null:round(maxHeading),maxError:round(maxError)})
    }
    trials.push({spin,keys:track.times.length,measures})
  }
  return {poses,stations:stations+1,vertices:data.length/3,trials}
}
if(typeof process!=='undefined' && process.argv[1]?.endsWith('test.mjs'))console.log(JSON.stringify(run(),null,2))

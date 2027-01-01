export const stations=64, across=10, width=1.04
export const methods=['Chord','Local','Adaptive']
export const spins=[90,120,180,240,360]
const rad=Math.PI/180

// The same motion clock drives lateral movement and angular travel.
// Equal angular intervals are shorter in time near the fast middle.
export function progress(t){
  return t-.68*Math.sin(2*Math.PI*t)/(2*Math.PI)
}
export function keyTimes(spin){
  const intervals=Math.ceil(spin/30)
  return Array.from({length:intervals+1},(_,i)=>{
    if(i===0 || i===intervals)return i/intervals
    let lo=0,hi=1
    for(let j=0;j<50;j++){
      const mid=(lo+hi)/2
      if(progress(mid)<i/intervals)lo=mid
      else hi=mid
    }
    return (lo+hi)/2
  })
}
export function section(s,t,spin){
  const u=progress(t)-.5
  const travel=spin*(1-.34*(2*s-1)**2)
  const roll=(travel*u+38*(2*s-1))*rad
  return {
    x:.19*Math.sin(2*Math.PI*s)+.52*u,
    y:1.42-2.84*s,
    z:.16*Math.sin(Math.PI*s)+.18*u,
    c:Math.cos(roll),d:Math.sin(roll)
  }
}

function bake(t,spin){
  const data=new Float64Array((stations+1)*(across+1)*3)
  for(let i=0,k=0;i<=stations;i++){
    const {x,y,z,c,d}=section(i/stations,t,spin)
    for(let j=0;j<=across;j++){
      const u=width*(j/across-.5)
      data[k++]=x+c*u
      data[k++]=y
      data[k++]=z+d*u
    }
  }
  return data
}

export function makeTrack(spin){
  const times=keyTimes(spin)
  const keys=times.map(t=>bake(t,spin))
  function sample(t,method,out){
    if(method==='Local'){
      out.set(bake(t,spin))
      return out
    }
    const count=keys.length-1
    const interval=method==='Chord'?0:Math.min(count-1,Math.floor(progress(t)*count))
    const a=keys[interval],b=keys[method==='Chord'?count:interval+1]
    const u=method==='Chord'?t:(t-times[interval])/(times[interval+1]-times[interval])
    for(let k=0;k<out.length;k++)out[k]=a[k]+u*(b[k]-a[k])
    return out
  }
  return {times,sample}
}

export function widthAt(vertices,station=stations/2){
  const i=station*(across+1)*3,j=i+across*3
  return Math.hypot(vertices[j]-vertices[i],vertices[j+1]-vertices[i+1],vertices[j+2]-vertices[i+2])
}
export function travelAt(vertices){
  const i=stations/2*(across+1)*3,j=i+across*3
  return Math.atan2(vertices[j+2]-vertices[i+2],vertices[j]-vertices[i])
}

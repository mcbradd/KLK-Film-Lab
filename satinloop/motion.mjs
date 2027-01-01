export const last=96, n=120, width=.68, rolls=[0,90,180]
export const views={front:[0,0],side:[78,14],back:[180,0],reset:[38,-12]}
const pi=Math.PI
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]]
const unit=a=>{
  const magnitude=Math.hypot(...a)
  if(magnitude<1e-9)throw Error('Degenerate reference axis')
  return a.map(x=>x/magnitude)
}
export const degrees=(a,b)=>Math.acos(Math.min(1,Math.max(-1,dot(a,b))))*180/pi

// Rotate by the shortest turn from the previous tangent a to b.
// The sampled path never contains antiparallel neighboring tangents.
function carry(v,a,b){
  const d=dot(a,b), axis=cross(a,b), first=cross(axis,v)
  if(d<=-1+1e-8)throw Error('Tangent reversal requires a specified turn axis')
  const r=add(add(v,first),cross(axis,first),1/(1+d))
  return unit(add(r,b,-dot(r,b)))
}
export function ribbon(frame,transport,roll=90,count=n){
  const phase=2*pi*((frame%last)-last/2)/last
  const swing=.57*Math.sin(phase), drive=.55*(1-Math.cos(phase))
  const start=-5*pi/8
  const rows=[]
  let axis
  for(let i=0;i<=count;i++){
    const u=i/count, angle=start+u*2*pi
    const c=Math.cos(angle), s=Math.sin(angle)
    const center=[1.64*c+drive*(1-u)**3,1.53*s+.28*drive*(1-u)**2,
      .36*(angle-s-start-pi)+swing*(s-Math.sin(start))]
    const tangent=unit([-1.64*s-3*drive*(1-u)**2/(2*pi),
      1.53*c-.56*drive*(1-u)/(2*pi), .36*(1-c)+swing*c])
    if(!i || !transport)axis=unit(cross([0,1,0],tangent))
    else axis=carry(axis,rows[i-1].tangent,tangent)
    // Keep artist roll separate from the unrolled frame.
    const spin=(52+roll*u)*pi/180
    const across=add(axis.map(v=>v*Math.cos(spin)),cross(tangent,axis),Math.sin(spin))
    rows.push({center,tangent,across})
  }
  return rows
}
export function inspect(rows){
  let turn=0, narrow=width, at=0
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1].across,b=rows[i].across
    const d=degrees(a,b)
    if(d>turn){turn=d;at=i-1}
    narrow=Math.min(narrow,Math.hypot(...add(a,b))*width/2)
  }
  return {turn,narrow,at}
}

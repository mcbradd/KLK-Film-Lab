import {count,width,dx,half} from './solve.mjs'
function pointSegment(x,y,a,b,c,d){
  const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)))
  return (x-a-t*u)**2+(y-b-t*v)**2
}
// The swatch is an extrusion. Once the centerline is strictly above it,
// the projected segments are disjoint. Their nearest points in XY include
// at least one endpoint. Subtract the larger radius of each tapered link.
export function clearance(p,row){
  let best=Infinity
  for(let i=0;i<count;i++){
    const [a,b]=p[i],[c,d]=p[i+1],r=width(i)
    for(let j=1;j<row.length;j++){
      const x=j*dx-half,y=row[j],h=row[j-1]
      if(Math.max(a,c)+r+best<x-dx||Math.min(a,c)-r-best>x)continue
      best=Math.min(best,Math.sqrt(Math.min(pointSegment(a,b,x-dx,h,x,y),pointSegment(c,d,x-dx,h,x,y),
        pointSegment(x-dx,h,a,b,c,d),pointSegment(x,y,a,b,c,d)))-r)
    }
  }
  return best
}

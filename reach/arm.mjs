export const length=300
export const x=480
export const end=48
const depthLimit=Math.sqrt(4*length*length-x*x)
export const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))

// Positive depth goes away from the front camera. The shutter closes before
// the depth guess changes. Both wrists stay on the same front camera ray.
export function pose(frame,guess=100){
  const u=Math.abs(frame-24)
  const shutter=Math.max(0,Math.min(1,(u-8)/6))
  const panelY=305*shutter*shutter*(3-2*shutter)
  const bend=(56-8*Math.sin(Math.PI*frame/end)**2)*Math.PI/180
  const y=length*Math.sin(bend/2)
  const z=Math.sqrt((2*length*Math.cos(bend/2))**2-x*x)
  const wave=u<6?Math.cos(Math.PI*u/12)**4:0
  const target=z+(depthLimit-.003-z)*wave*guess/100
  const lockedY=Math.sqrt(length**2-(x*x+target*target)/4)
  return {
    panelY,
    locked:{elbow:[x/2,lockedY,-target/2],wrist:[x,0,-target],degrees:2*Math.asin(lockedY/length)*180/Math.PI},
    free:{elbow:[x/2,y,-z/2],wrist:[x,0,-z],degrees:bend*180/Math.PI},
    miss:target-z
  }
}

export const last=120, fps=30, n=80
// Discrete torsion springs on a prescribed guide. The pulse acts at one
// patch only. Both ends stay clamped. The response is linear in gust size.
export function simulate(steps=12) {
  const dt=1/(fps*steps)
  const twist=new Float64Array(n+1), speed=twist.slice()
  const patch=twist.map((_,i)=>Math.exp(-.5*((i-17)/5)**2))
  patch[0]=patch[n]=0
  const frames=[]
  for(let k=0;k<=steps*last;k++){
    const t=k*dt
    const pulse=t<.65?Math.sin(Math.PI*t/.65)**2:0
    if(k%steps===0) frames.push([patch.map(x=>x*pulse),twist.slice()])
    for(let i=1;i<n;i++){
      const neighbors=twist[i-1]+twist[i+1]-2*twist[i]
      const torque=2500*neighbors-7*twist[i]+48*patch[i]*pulse
      speed[i]=(speed[i]+dt*torque)/(1+1.65*dt)
    }
    for(let i=1;i<n;i++)twist[i]+=dt*speed[i]
  }
  return frames
}

export const sections=96, bands=20, last=96, ribs=12
export const count=(sections+1)*(bands+1)
const tau=2*Math.PI

export function topology(){
  const faces=[]
  for(let j=0;j<bands;j++){
    for(let i=0;i<sections;i++){
      const a=j*(sections+1)+i,b=a+sections+1
      faces.push(a,b,a+1,b,b+1,a+1)
    }
  }
  return new Uint16Array(faces)
}

export function pose(frame){
  const points=new Float32Array(count*3)
  const t=tau*(frame%last)/last
  const open=1.04+.24*Math.sin(t)
  for(let j=0,k=0;j<=bands;j++){
    const v=j/bands
    for(let i=0;i<=sections;i++){
      const u=2*i/sections-1
      const fold=Math.cos(tau*ribs*i/sections)
      const wave=Math.sin(t+2.8*u)
      const angle=u*open+v*v*.13*Math.sin(t-2*u)
      const radius=.28+v*(1.99+.09*wave)+.03*v*fold
      const x=radius*Math.sin(angle)
      const y=radius*Math.cos(angle)
      const z=v*(.10*fold+.40*wave+.35*u*Math.cos(t)+.17*Math.sin(t+v*3))
      points[k++]=x
      points[k++]=y
      points[k++]=z
    }
  }
  return points
}

export function sequence(){
  return Array.from({length:last+1},(_,frame)=>pose(frame))
}

export function normals(points,indices,out){
  out.fill(0)
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const x=points[b]-points[a],y=points[b+1]-points[a+1],z=points[b+2]-points[a+2]
    const u=points[c]-points[a],v=points[c+1]-points[a+1],w=points[c+2]-points[a+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    for(let j=0;j<3;j++){
      const k=indices[i+j]*3
      out[k]+=nx
      out[k+1]+=ny
      out[k+2]+=nz
    }
  }
  for(let k=0;k<out.length;k+=3){
    const length=Math.hypot(out[k],out[k+1],out[k+2])
    if(!length)throw Error('Degenerate vertex')
    out[k]/=length
    out[k+1]/=length
    out[k+2]/=length
  }
}

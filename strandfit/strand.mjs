// Millimetres. All directions refer to the same root-local coordinate frame.
const {sin,cos,hypot,abs,PI,floor,ceil,round}=Math
export const links=28, duration=48, steps=8
export const lengths=Float32Array.from({length:links},(_,i)=>8-i/16)
export const methods=['round','angular','endpoint']
export const plus=(a,b)=>a.map((v,i)=>v+b[i])
export const sub=(a,b)=>a.map((v,i)=>v-b[i])
export const mul=(a,s)=>a.map(v=>s*v)
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const mag=a=>hypot(...a)
export const unit=a=>mul(a,1/mag(a))
const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3])
const origin=()=>[0,0,0]
const sign=x=>x<0?-1:1

function source(frame,i){
  const u=(i+.5)/links,t=frame*2*PI/duration
  const sweep=.62*sin(t-1.9*u)+.24*sin(2*t+4*u)+.25*cos(PI*3*u)
  const curl=.5*sin(6*u-t)+.25*cos(t*3-2*u)
  return unit([sin(sweep)*cos(curl),-cos(sweep)*cos(curl),sin(curl)])
}
function fold(x,y){return [(1-abs(y))*sign(x),(1-abs(x))*sign(y)]}
function encode(v){
  const [x,y,z]=mul(v,1/(abs(v[0])+abs(v[1])+abs(v[2])))
  return (z<0?fold(x,y):[x,y]).map(t=>127*t)
}
export function decode(a,b){
  let x=a/127,y=b/127
  const z=1-abs(x)-abs(y)
  if(z<0)[x,y]=fold(x,y)
  return unit([x,y,z])
}
export function pack(method){
  const stride=method==='source'?3:2
  const data=new (stride===3?Float32Array:Int8Array)((duration+1)*links*stride)
  for(let f=0;f<=duration;f++){
    // Errors are carried along the chain, never across animation frames.
    let error=origin()
    for(let i=0;i<links;i++){
      const raw=source(f,i).map(Math.fround),offset=(f*links+i)*stride
      if(stride===3){data.set(raw,offset);continue}
      const v=unit(raw)
      const [x,y]=encode(v)
      if(method==='round'){data.set([round(x),round(y)],offset);continue}
      let best=Infinity,carry
      for(const a of [floor(x),ceil(x)])for(const b of [floor(y),ceil(y)]){
        const delta=mul(sub(decode(a,b),v),lengths[i])
        const next=plus(error,delta)
        const score=method==='angular'?dot(delta,delta):dot(next,next)
        if(score<best){data.set([a,b],offset);carry=next;best=score}
      }
      error=carry
    }
  }
  return data
}
export function pose(data,time){
  const source=data instanceof Float32Array, stride=source?3:2
  const f=Math.min(duration-1,floor(time)),u=time-f
  const p=[origin()]
  for(let i=0;i<links;i++){
    const j=(f*links+i)*stride,k=j+links*stride
    const dir=o=>source?unit([data[o],data[o+1],data[o+2]]):decode(data[o],data[o+1])
    const a=dir(j),b=dir(k)
    const d=unit(plus(mul(a,1-u),mul(b,u)))
    p.push(plus(p[i],mul(d,lengths[i])))
  }
  return p
}
export function probes(source){
  const out=[]
  // Each sphere is a separate stationary challenge. The encoder sees none.
  for(let frame=0;frame<duration;frame+=4){
    const p=pose(source,frame)
    for(const index of [9,19,26]){
      const t=unit(sub(p[index+1],p[index]))
      const a=unit(cross(t,[0,0,1])),b=cross(t,a)
      const mid=mul(plus(p[index],p[index+1]),.5)
      for(let side=0;side<4;side++){
        const n=[a,b,mul(a,-1),mul(b,-1)][side]
        for(const offset of [.05,.2]){
          out.push({center:plus(mid,mul(n,12+offset)),frame,index,side,offset})
        }
      }
    }
  }
  return out
}
export function gap(p,probe){
  let best=Infinity
  const c=probe.center
  for(let i=0;i<links;i++){
    const a=p[i],b=p[i+1]
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    const t=Math.min(1,Math.max(0,(x*u+y*v+z*w)/(x*x+y*y+z*z)))
    const d=(u-t*x)**2+(v-t*y)**2+(w-t*z)**2
    if(d<best)best=d
  }
  return Math.sqrt(best)-12
}

// Millimetres. A 24 fps frame has four samples. Both ankle targets are 90 mm above the deck.
export const link = 450, reach = 890, last = 48, ankleHeight = 90
export const widths = [420,720,1000]
const samples = Array.from({length:last*4+1},(_,i)=>i)
function tracks(width){
  const x = samples.map(i=>235*Math.sin(Math.PI*i/96))
  const planned = samples.map(i=>865+18*Math.cos(Math.PI*i/48))
  const cap = planned.map((y,i)=>Math.min(y,Math.sqrt(reach**2-(Math.abs(x[i])+width/2-90)**2)))
  const anticipate = cap.map((_,i)=>Math.min(...cap.map((v,j)=>v+.09*(j-i)**2)))
  const average = cap.map((_,i)=>{
    let sum=0
    for(let j=i-6;j<=i+6;j++) sum+=cap[Math.min(last*4,Math.max(0,j))]
    return sum/13
  })
  const excess = Math.max(...average.map((v,i)=>v-cap[i]))
  return {x,clamp:planned,cap,anticipate,average,biased:average.map(v=>v-excess)}
}
const paths = new Map(widths.map(w=>[w,tracks(w)]))

export function pose(frame,width,mode){
  const t=paths.get(width), i=frame*4
  const x=t.x[i], y=t[mode][i]
  const legs=[-1,1].map(side=>{
    const target=side*width/2, hip=x+side*90
    const dx=hip-target, distance=Math.hypot(dx,y)
    const residual=Math.max(0,1-reach/distance)
    const slip=dx*residual, lift=y*residual
    // The bend pole points straight forward. Both links retain their full length.
    const depth=Math.sqrt(link**2-(Math.min(distance,reach)/2)**2)
    return {target,slip,lift,
      hip:[hip,y+ankleHeight,0],
      knee:[(hip+target+slip)/2,(y+lift)/2+ankleHeight,depth],
      ankle:[target+slip,lift+ankleHeight,0]}
  })
  return {x,y,drop:t.clamp[i]-y,legs}
}

export async function run(){
 const rows=await (await fetch(new URL('./metrics.json',import.meta.url))).json()
 const frames=rows.map(([frame,yaw,elevation,[r,l]])=>({frame,yaw,elevation,right:r[0],left:l[0],rightPeak:r[1],leftPeak:l[1],rightBox:r[2],leftBox:l[2]}))
 const pairs=[10,48].map(frame=>{
   const a=frames.find(x=>x.frame===frame&&x.yaw===0)
   const b=frames.find(x=>x.frame===frame&&x.yaw===-5)
   return {frame,front:[a.right,a.left],tilted:[b.right,b.left],rightDelta:b.right-a.right,leftDelta:b.left-a.left}
 })
 return {resolution:[1920,1080],frames,pairs}
}

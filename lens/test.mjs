export async function run(){
 const load=async path=>(await fetch(new URL(path,import.meta.url))).json()
 const [d,edit]=await Promise.all([load('./result.json'),load('../edit/result.json')])
 if(d.source!==edit.playerSHA256||d.errors.length)throw Error('Mismatched capture')
 return d.samples.map(({yaw,edited,fov})=>{
  const err=Math.max(...fov.map((v,i)=>Math.abs(v-(edited?360/Math.PI*Math.atan(edit.sensorHeightMm/(2*edit.editedMm[i])):edit.webDegrees[i]))))
  const changed=fov.flatMap((v,i)=>Math.abs(v-edit.webDegrees[i])>1e-5?[i]:[])
  if(err>1e-5||fov.length!==361||changed.length!==(edited?23:0))throw Error('Lens transfer regression')
  return {yaw,edited,changed:changed.length,first:changed[0],last:changed.at(-1),peakFrame:fov.indexOf(Math.min(...fov)),minimumDegrees:Math.min(...fov),maxDifferenceDegrees:err}
 })
}

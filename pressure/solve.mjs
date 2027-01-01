// Original synthetic cuff. Units are millimeters and frame counts.
export const segments = 128, rows = 29, last = 128, radius = 30, ball = 10
export const methods = ['ring','unwrapped','local','spread']
const angles = Array.from({length:segments+1}, (_,i) => 2*Math.PI*i/segments)
const directions = angles.map(t => [Math.sin(t), Math.cos(t)])
directions[segments] = directions[0]

export function sample(frame, method) {
  const t = frame/last
  const spin = 0.8*t-0.4
  const depth = frame === 0 || frame === last ? 0 : 4*Math.sin(Math.PI*t)**2
  const distance = radius+ball-depth
  const center = [distance*Math.sin(spin), 0, distance*Math.cos(spin)]
  const points = new Float64Array(rows*(segments+1)*3)
  for (let i=0; i<=segments; i++) {
    const delta = angles[i]-spin
    const cosine = Math.cos(delta)
    const along = distance*cosine
    const lateral = distance*Math.sin(delta)
    const [x,z] = directions[i]
    for (let row=0; row<rows; row++) {
      const y = row-14
      let dent
      if (method === 'ring') {
        dent = depth*Math.exp(-y*y/50)
      } else if (method === 'unwrapped') {
        dent = depth*Math.exp(-((radius*delta)**2+y*y)/50)
      } else if (method === 'local') {
        // Project along a radial ray onto a padded sphere. Soften the edge.
        const excess = along > radius ? radius-along+Math.sqrt(Math.max(0,(ball+0.25)**2-lateral*lateral-y*y)) : -1
        dent = (Math.max(0,excess) + Math.max(0,0.5-Math.abs(excess))**2/2)*Math.min(1,depth/0.5)
      } else {
        // Chord distance wraps around the duplicate seam. Fade from 9 to 14 mm.
        const d2 = 2*radius*radius*(1-cosine)+y*y
        const fade = Math.max(0,Math.min(1,(14-Math.sqrt(d2))/5))
        dent = (depth+Math.min(0.12,depth))*Math.exp(-d2/98)*fade**2*(3-2*fade)
      }
      const index = 3*(row*(segments+1)+i)
      points[index] = (radius-dent)*x
      points[index+1] = y
      points[index+2] = (radius-dent)*z
    }
  }
  return {points,center}
}

export const triangles = []
for (let row=0; row<rows-1; row++) {
  for (let col=0; col<segments; col++) {
    const a = row*(segments+1)+col, d = a+segments+1
    triangles.push(a,a+1,d+1,a,d+1,d)
  }
}

export function markers(points) {
  let seam = 0
  for (let row=0; row<rows; row++) {
    const a = 3*row*(segments+1), b = a+3*segments
    seam = Math.max(seam,Math.hypot(points[a]-points[b],points[a+2]-points[b+2]))
  }
  const opposite = radius+points[3*(14*(segments+1)+segments/2)+2]
  return {seam,opposite}
}

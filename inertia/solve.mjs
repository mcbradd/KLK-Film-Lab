// Metres, seconds, Y up. Samples are independent so a seek never steps the solver.
export function offset(frame) {
  const t = Math.max(0, Math.min(1, frame / 12))
  return 0.64 * t * t * (3 - 2 * t) - 0.32
}

export function solve(kind = 'cloth', damping = 5) {
  if (kind !== 'cloth' && kind !== 'hair') throw new RangeError('Expected cloth or hair')
  if (!Number.isFinite(damping) || damping < 0) throw new RangeError('Invalid damping')
  const cloth = kind === 'cloth'
  const cols = cloth ? 19 : 15, rows = cloth ? 21 : 17
  const stride = 3 * cols
  const rest = new Float64Array(stride * rows)
  for (let c = 0; c < cols; c++) {
    const u = c / (cols - 1)
    const length = cloth ? 0.9 : 0.90 - 0.15 * (2*u-1)**2 - 0.075 * Math.sin(c*1.9)**2
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1), i = r * stride + 3*c
      rest[i] = offset(0) + 0.68 * (u - 0.5)
      rest[i+1] = 0.5 - t * length
      if (cloth) {
        rest[i+2] = 0.021 * Math.sin(6*Math.PI*u)
      } else {
        rest[i] += (u-0.5) * 0.072*t*t + 0.012*t*Math.sin(5*t + c*0.83)
        rest[i+2] = 0.035*Math.sin(c*2.3) + 0.047*t*Math.sin(4*t + c*0.71)
      }
    }
  }
  const p = rest.slice(), prev = rest.slice()
  const dist = (i,j) => Math.hypot(rest[i]-rest[j],rest[i+1]-rest[j+1],rest[i+2]-rest[j+2])
  const edges = [], lengths = new Float64Array(rows * cols)
  const link = (i,j,k) => edges.push(i,j,dist(i,j),k)
  for (let i = stride; i < p.length; i += 3) {
    lengths[i/3] = dist(i, i-stride)
    if (cloth && i % stride) {
      link(i-3, i, 1)
      link(i-stride-3, i, 0.08)
      link(i-stride, i-3, 0.08)
      if (i % stride >= 6) link(i-6, i, 0.14)
    }
  }
  // Project the crosswise, diagonal and soft two-span cloth links.
  function weave(reverse, horizontalOnly = false) {
    for (let n = 0; n < edges.length; n += 4) {
      const e = reverse ? edges.length - 4 - n : n
      if (horizontalOnly && edges[e+3] < 1) continue
      const i = edges[e], j = edges[e+1]
      const x=p[j]-p[i], y=p[j+1]-p[i+1], z=p[j+2]-p[i+2]
      const free = i >= stride
      const s = (1 - edges[e+2] / Math.sqrt(x*x+y*y+z*z)) * edges[e+3] * (free ? 0.5 : 1)
      if (free) { p[i]+=s*x; p[i+1]+=s*y; p[i+2]+=s*z }
      p[j]-=s*x; p[j+1]-=s*y; p[j+2]-=s*z
    }
  }
  // Coupled distance projection down a column. The first point is pinned.
  // J J^T is tridiagonal since only adjacent segments share a free node.
  const dirs = new Float64Array(3*rows)
  const diag = new Float64Array(rows), rhs = new Float64Array(rows), off = new Float64Array(rows)
  function projectColumn(c) {
    for (let r = 1; r < rows; r++) {
      const i = r * stride + 3*c, j = i - stride, k = 3*r
      const x=p[i]-p[j], y=p[i+1]-p[j+1], z=p[i+2]-p[j+2]
      const d = Math.sqrt(x*x+y*y+z*z)
      dirs[k]=x/d; dirs[k+1]=y/d; dirs[k+2]=z/d
      rhs[r]=lengths[i/3]-d
      if (r === 1) { diag[r]=1; continue }
      off[r] = -(x*dirs[k-3]+y*dirs[k-2]+z*dirs[k-1])/d
      const factor = off[r]/diag[r-1]
      diag[r] = 2 - factor * off[r]
      rhs[r] -= factor * rhs[r-1]
    }
    for (let r=rows-1; r>0; r--) {
      const lambda = rhs[r] / diag[r]
      rhs[r-1] -= off[r] * lambda
      for (let axis=0; axis<3; axis++) {
        const i = r*stride + 3*c + axis
        const correction = lambda * dirs[3*r+axis]
        p[i] += correction
        if (r>1) p[i-stride] -= correction
      }
    }
  }
  const frames = [Float32Array.from(rest)]
  const steps = cloth ? 7 : 5, dt = 1 / (24*steps), drag = Math.exp(-damping*dt)
  for (let step=1; step<=72*steps; step++) {
    const move = offset(step/steps) - offset(0)
    for (let i=0; i<stride; i+=3) p[i]=rest[i]+move
    for (let i=stride; i<p.length; i+=3) {
      for (let axis=0; axis<3; axis++) {
        const j=i+axis, old=p[j]
        // Gravity plus a weak style spring towards the moving rest shape.
        const acceleration = axis === 1 ? -9.81 :
          (rest[j]+(axis===0 ? move : 0)-old) * (cloth ? 7 : 15)
        p[j] += (old-prev[j])*drag + acceleration*dt*dt
        prev[j]=old
      }
    }
    for (let pass=0; pass<2; pass++) {
      if (cloth) weave(pass===1)
      for (let c=0; c<cols; c++) projectColumn(c)
    }
    // Relax the width error left by the vertical projection.
    if (cloth) { weave(false,true); weave(true,true) }
    if (step % steps === 0) frames.push(Float32Array.from(p))
  }
  return {frames, cols, rows}
}

import {Triangle,Vector3} from '../vendor/three.js'
import {sample,segments,rows,last,ball,triangles,markers,methods} from './solve.mjs'

function closest(points,center) {
  const triangle = new Triangle(), target = new Vector3()
  const sphere = new Vector3(...center)
  let minimum = Infinity
  for (let i=0; i<triangles.length; i+=3) {
    triangle.a.fromArray(points,3*triangles[i])
    triangle.b.fromArray(points,3*triangles[i+1])
    triangle.c.fromArray(points,3*triangles[i+2])
    triangle.closestPointToPoint(sphere,target)
    minimum = Math.min(minimum,target.distanceToSquared(sphere))
  }
  return Math.sqrt(minimum)-ball
}

function length(points,a,b) {
  return Math.hypot(points[a]-points[b],points[a+1]-points[b+1],points[a+2]-points[b+2])
}

function edgeChange(points,rest) {
  let peak = 0
  for (let row=0; row<rows; row++) {
    for (let col=0; col<=segments; col++) {
      const a = 3*(row*(segments+1)+col)
      for (const step of [1,segments+1]) {
        if (step===1 ? col===segments : row===rows-1) continue
        const b = a+3*step
        peak = Math.max(peak,Math.abs(length(points,a,b)/length(rest,a,b)-1))
      }
    }
  }
  return 100*peak
}

function seekOrder() {
  const frames = Array.from({length:last+1},(_,i)=>i)
  const reverse = [...frames].reverse()
  let seed = 41
  for (let i=last; i>0; i--) {
    seed = (1664525*seed+1013904223)>>>0
    const j = seed%(i+1)
    ;[frames[i],frames[j]] = [frames[j],frames[i]]
  }
  return [...reverse,...frames,...Array(10).fill(64),65]
}

const same = (a,b) => a.every((x,i)=>Object.is(x,b[i]))
const rounded = n => +n.toFixed(6)
export function run() {
  const order = seekOrder()
  const trials = methods.map(method=>{
    const poses = Array.from({length:last+1},(_,f)=>sample(f,method))
    const rest = poses[0].points
    let minGap=Infinity, maxGap=-Infinity, peakSeam=0, opposite=0, peakEdge=0, peakPressGap
    for (const [f,{points,center}] of poses.entries()) {
      const gap = closest(points,center)
      const displacement = markers(points)
      minGap = Math.min(gap,minGap)
      maxGap = Math.max(gap,maxGap)
      peakSeam = Math.max(peakSeam,displacement.seam)
      opposite = Math.max(opposite,displacement.opposite)
      peakEdge = Math.max(peakEdge,edgeChange(points,rest))
      if (f===64) peakPressGap = gap
    }
    const identicalSeeks = order.every(f=>{
      const pose = sample(f,method)
      return same(pose.points,poses[f].points) && same(pose.center,poses[f].center)
    })
    return {method,minGapMM:rounded(minGap),maxGapMM:rounded(maxGap),
      peakPressGapMM:rounded(peakPressGap),peakSeamMM:+peakSeam.toPrecision(6),
      oppositeMM:rounded(opposite),peakEdgeChangePercent:rounded(peakEdge),
      identicalSeeks,reset:same(rest,poses[last].points)}
  })
  return {poses:last+1,triangles:triangles.length/3,seeks:order.length,trials}
}

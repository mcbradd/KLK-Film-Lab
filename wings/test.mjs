import input from './samples.mjs'

export function run() {
  const {samples, ...meta} = input
  const outside = samples.map(({frame,outer}) => ({frame,contacts:outer}))
  const summary = subset => ({
    samples:subset.length,
    anyCrossing:subset.filter(s=>s.contacts.length).length,
    pairs:Object.fromEntries([...new Set(subset.flatMap(s=>s.contacts))].map(key=>{
      const frames = subset.filter(s=>s.contacts.includes(key)).map(s=>s.frame)
      return [key,{count:frames.length,first:frames[0],last:frames.at(-1)}]
    }))
  })
  return {...meta,
    outside40mm:summary(outside),
    frames:summary(samples.filter(s=>Number.isInteger(s.frame))),
    halfSteps:summary(samples.filter(s=>!Number.isInteger(s.frame)))}
}


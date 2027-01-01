import {sample,mask,frames,triangles,decode} from './strip.mjs'

export function run() {
  const modes = ['coarse','corrected']
  const totals = modes.map(label => ({label,warningFrames:0,warnings:0,collapsed:0,maxErrorPercent:0,thinErrorPercent:0}))
  const trace = []
  let baseBytes = 0, residualBytes = mask.byteLength
  for (let frame = 0; frame < frames; frame++) {
    const {source,packet,corrected,rows} = sample(frame)
    baseBytes += packet.base.byteLength
    residualBytes += packet.residual.byteLength
    const replay = decode({base:packet.base.slice(),residual:packet.residual.slice()},mask.slice())
    if (corrected.some((v,i)=>v!==replay[i])) throw Error('Replay mismatch')
    for (let i = 0; i < source.length; i++) {
      const vertex = Math.floor(i/3)
      const precise = mask[vertex>>3] & (1 << (vertex%8))
      if (Math.abs(source[i]-corrected[i]) > (precise ? .000501 : .100501)) throw Error('Step exceeded')
    }
    const record = {frame}
    for (const total of totals) {
      let warnings = 0
      for (const row of rows) {
        if (!(row.original > 0)) throw Error('Degenerate source')
        const ratio = row[total.label]/row.original
        if (ratio < .5 || ratio > 1.5) warnings++
        if (ratio < 1e-9) total.collapsed++
        if (row.original < .04) total.thinErrorPercent = Math.max(total.thinErrorPercent,100*Math.abs(1-ratio))
        total.maxErrorPercent = Math.max(total.maxErrorPercent,100*Math.abs(1-ratio))
      }
      total.warnings += warnings
      if (warnings) total.warningFrames++
      record[total.label] = warnings
    }
    trace.push(record)
  }
  for (const total of totals) {
    total.maxErrorPercent = +total.maxErrorPercent.toFixed(3)
    total.thinErrorPercent = +total.thinErrorPercent.toFixed(3)
  }
  if (!totals[0].collapsed || totals[1].warnings) throw Error('Area regression')
  return {frames,triangles:triangles.length,vertices:sample(0).source.length/3,
    selected:sample(0).packet.residual.length/3,baseBytes,residualBytes,totals,trace}
}

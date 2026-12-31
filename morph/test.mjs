export async function run() {
  const {meta,runs} = await (await fetch(new URL('./trace.json',import.meta.url))).json()
  const at = meta.frames.indexOf(260.5)
  const peak = meta.frames.indexOf(260)
  return {
    vertices:meta.vertexCount,
    independentSamples:meta.frames.filter(f=>f*8%1).length,
    weightAt260_5:meta.weights[at],
    peakMM:meta.peakMM[peak],
    runs:runs.map(run=>{
      const rows=run.samples.map(([weight,offset,pose],i)=>({
        frame:meta.frames[i],weightError:Math.abs(weight-meta.weights[i]),offset,pose
      }))
      const max = (key,filter) => Math.max(...rows.filter(filter).map(row=>row[key]))
      const whole = row=>Number.isInteger(row.frame)
      const independent = row=>row.frame*8%1!==0
      return {
        variant:run.variant,
        keys:run.weightKeys,
        extraBytes:run.bytes-runs[0].bytes,
        matched:run.matched,
        localMM:run.maxLocalMM,
        wholeOffsetMM:max('offset',whole),
        independentOffsetMM:max('offset',independent),
        independentWeightError:max('weightError',independent),
        independentPoseMM:max('pose',independent),
        weightAt260_5:run.samples[at][0],
        offsetAt260_5MM:run.samples[at][1],
        peakMM:run.samples[peak][3]
      }
    })
  }
}

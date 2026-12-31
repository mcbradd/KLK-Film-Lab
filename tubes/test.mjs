function stats(values) {
  const sorted = values.slice().sort((a,b)=>a-b)
  const middle = sorted.length/2
  return {
    median:+((sorted[middle-1]+sorted[middle])/2).toFixed(3),
    p95:+sorted[Math.ceil(sorted.length*.95)-1].toFixed(3)
  }
}

export async function run() {
  const url = new URL('./result.json',import.meta.url)
  const response = await fetch(url)
  if (!response.ok) throw Error('Missing GPU measurements')
  const {passes,...device} = await response.json()
  return {
    ...device,
    passes:passes.map(({sides,hidden,visible,rows})=>{
      if (rows.length!==120 || !hidden || !visible) throw Error('Incomplete orbit or depth check')
      return {
        sides,
        triangles:380+2*16*95*sides*2,
        hiddenBrightPixels:hidden,
        visibleBrightPixels:visible,
        frameMs:stats(rows.map(row=>row[0])),
        gpuMs:stats(rows.map(row=>row[1]/1e6)),
        intervalsOver25ms:rows.filter(row=>row[0]>25).length
      }
    })
  }
}

export async function run() {
  const response = await fetch(new URL('result.json', import.meta.url))
  const {baselineMm, editedMm, webDegrees, sensorHeightMm} = await response.json()
  const changed = []
  for (const [index, lens] of editedMm.entries()) {
    if (Math.abs(lens - baselineMm) > 1e-5) changed.push(index + 1)
  }
  const peakMm = Math.max(...editedMm)
  return {
    sampledFrames: editedMm.length,
    firstChanged: changed[0],
    lastChanged: changed.at(-1),
    changedFrames: changed.length,
    unchangedFrames: editedMm.length - changed.length,
    peakFrame: editedMm.indexOf(peakMm) + 1,
    peakMm,
    peakDegrees: 360 / Math.PI * Math.atan(sensorHeightMm / (2 * peakMm)),
    webChangedFrames: webDegrees.filter(angle => angle !== webDegrees[0]).length,
    webDegrees: webDegrees[0]
  }
}

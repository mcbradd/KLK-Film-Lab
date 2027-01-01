export async function run() {
  const rows = await (await fetch(new URL('result.json', import.meta.url))).json()
  const poses = [0, 1.125, 15.37, 59.99].flatMap(tick =>
    Array.from({length: 24}, (_, i) => [tick, i * 15]))
  if (rows.length !== poses.length) throw new Error('Missing poses')
  rows.forEach(({tick, degrees, flat, attribute, control, repeat}, i) => {
    if (tick !== poses[i][0] || degrees !== poses[i][1] || repeat.length !== 3 ||
        [flat, attribute, ...repeat].some(v => v !== 0) ||
        !Number.isInteger(control) || control <= 0 || control > 640*360) {
      throw new Error('Invalid comparison at pose ' + i)
    }
  })
  return rows
}

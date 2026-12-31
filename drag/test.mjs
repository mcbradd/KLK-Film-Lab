function analyze({moves, rows, before, after}, input) {
  const delays = []
  let lastYaw = before.yaw
  let sweep = 0
  const steps = []
  for (const [, , yaw] of rows) {
    const delta = (yaw - lastYaw + 540) % 360 - 180
    if (delta) steps.push(delta)
    sweep += delta
    lastYaw = yaw
  }
  for (const [time, , , x] of moves) {
    const expected = (before.yaw + (960-x)*360/1280) % 360
    const match = rows.find(([ms, , yaw]) => ms >= time && yaw === expected)
    if (match) delays.push(match[0]-time)
  }
  delays.sort((a,b)=>a-b)
  const percentile = p => delays.length ? Number(delays[Math.ceil(delays.length*p)-1].toFixed(2)) : null
  return {
    startYaw: before.yaw, endYaw: after.yaw, sweep, largestStep: Math.max(0,...steps.map(Math.abs)),
    moves: moves.length, matched: delays.length, trustedCaptured: moves.every(
      ([,type,trusted,,,captured]) => input === type && trusted && captured),
    held: rows.every(([,frame,,,playing]) => frame === 180 && !playing),
    medianMs: percentile(.5), p95Ms: percentile(.95), maxMs: percentile(1)
  }
}

export async function run() {
  const {browser, build, runs} = await (await fetch(new URL('./result.json', import.meta.url))).json()
  return {browser, build, runs: runs.map(({input, passes, angles, held, sought, resumed}) => ({
    input, passes: passes.map(pass => analyze(pass,input)),
    looks: angles.map(({states,changedPixels}) => ({
      yaw: states[0].yaw,
      selected: states.map(s => s.look),
      selectionsMatch: states.map(s => s.look).join(',') === 'Start,Mid,Final,auto',
      distinct: Object.values(changedPixels).every(count => count > 0),
      fixed: states.every(s => s.yaw === states[0].yaw && s.pitch === 0 && s.frame === 180 && !s.playing),
      changedPixels
    })),
    seekFrame: sought.frame, resumedFrame: resumed.frame,
    retainedView: [sought,resumed].every(s => s.yaw === held.yaw && s.pitch === held.pitch),
    resumed: !sought.playing && resumed.playing && resumed.frame > sought.frame
  }))}
}

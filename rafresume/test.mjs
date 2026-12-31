import {begin, position, player, lastFrame, fps} from './clock.mjs'

function require(condition, reason) {
  if (!condition) throw new Error(reason)
}
const round = x => Number(x.toFixed(6))
const close = (a,b) => Math.abs(a-b) < 1e-9
const rates = [.25, 1, 2]
const intervals = [8, 16, 24, 33, 50]
const holds = [0, .125, 84.5, 298.25, 359.75]
const pauses = [0, 250, 1500]
const lags = [0, .25, .5, 1]

function trial(interval) {
  let runs = 0, stale = 0, backwards = 0, fixedBackwards = 0, wholeBins = 0
  let maxRollback = 0, maxClampedError = 0, freshMismatch = 0, ends = 0
  for (const rate of rates) {
    for (const held of holds) {
      for (const pause of pauses) {
        for (const lag of lags) {
          const origin = 2000 + pause
          const raw = player(false)
          const guarded = player(true)
          const pair = [raw, guarded]
          for (const p of pair) {
            p.seek(held)
            const previous = p.resume(1000, rate)
            p.pause()
            require(!p.tick(previous, origin - 1) && p.frame === held, 'Pause advanced')
          }
          const segments = pair.map(p => p.resume(origin, rate))
          const stamp = origin - interval * lag
          pair.forEach((p,i) => p.tick(segments[i], stamp))
          runs++
          if (stamp < origin) stale++
          if (raw.frame < held) backwards++
          if (guarded.frame < held) fixedBackwards++
          if (Math.floor(raw.frame) < Math.floor(held)) wholeBins++
          maxRollback = Math.max(maxRollback, held - raw.frame)
          maxClampedError = Math.max(maxClampedError, Math.abs(guarded.frame-held))
          require(guarded.frame === held, 'Held pose changed')
          // Both variants retain their original time anchor after the first sample.
          for (const elapsed of [interval, interval*2, interval*4, 200000]) {
            const expected = Math.min(lastFrame, held + elapsed * fps * rate / 1000)
            pair.forEach((p,i) => p.tick(segments[i], origin+elapsed))
            if (!close(raw.frame,expected) || !close(guarded.frame,expected)) freshMismatch++
          }
          for (const [i,p] of pair.entries()) {
            require(p.frame===lastFrame && !p.running && p.ends===1, 'Endpoint failed')
            require(!p.tick(segments[i], origin+210000), 'Late callback accepted')
          }
          ends++
        }
      }
    }
  }
  require(fixedBackwards===0 && maxClampedError===0 && freshMismatch===0, 'Clock mismatch')
  return {intervalMs:interval, runs, stale, backwards, fixedBackwards, wholeBins,
    maxRollback:round(maxRollback), maxClampedError, freshMismatch, ends}
}

function repeatedSeeks() {
  let replacements = 0, pausedCallbacks = 0, endpointChecks = 0, activeReplacements = 0
  for (const interval of intervals) {
    for (const rate of rates) {
      const p = player(true)
      let current
      for (const held of [298.25, 3.125, 359.5, 0, 84.5, 27.75]) {
        p.seek(held)
        const stamp = 500 + interval * (replacements+1)
        const next = p.resume(stamp,rate)
        if (current) {
          require(!p.tick(current, stamp+1) && p.frame===held, 'Old segment replaced seek')
          replacements++
        }
        p.tick(next,stamp-interval/2)
        require(p.frame===held, 'First stamp moved hold')
        p.tick(next,stamp+interval/8)
        const saved = p.frame
        p.pause()
        require(!p.tick(next,stamp+250) && p.frame===saved, 'Paused transport moved')
        pausedCallbacks++
        current = next
      }
      p.seek(84.5)
      const old = p.resume(6000,rate)
      p.tick(old,6000+interval)
      p.seek(3.125)
      const next = p.resume(6100,rate)
      require(!p.tick(old,6101) && p.frame===3.125, 'Stale callback won after in-play seek')
      p.tick(next,6100+interval)
      require(close(p.frame,3.125+interval*fps*rate/1000), 'Fresh callback lost new origin')
      activeReplacements++
      p.seek(lastFrame)
      require(p.resume(4000,rate)===null && !p.running && p.frame===lastFrame, 'End restarted')
      p.seek(.125)
      const restart = p.resume(7000,rate)
      p.tick(restart,6999)
      require(p.frame===.125, 'Replay lost fraction')
      endpointChecks++
    }
  }
  return {replacements, activeReplacements, pausedCallbacks, endpointChecks}
}

export function run() {
  const trials = intervals.map(trial)
  const totals = Object.fromEntries(['runs','stale','backwards','fixedBackwards','wholeBins','freshMismatch','ends']
    .map(key => [key,trials.reduce((sum,row)=>sum+row[key],0)]))
  const example = begin(84.5, 2000)
  const trace = [-16,0,16,32].map(ms => ({ms, naive:round(position(example,2000+ms,false)),
    clamped:round(position(example,2000+ms,true))}))
  require(totals.backwards>0 && totals.fixedBackwards===0,'Missing rollback control')
  return {fps,lastFrame,rates,holds,pauses,lags,trials,totals,repeat:repeatedSeeks(),trace}
}


export function verifyCapture(data) {
  const rows = data.traces
  require(rows.length === 24 && rows.length === data.observations, 'Missing browser samples')
  let stale = 0, backwards = 0, guarded = 0, fresh = 0
  for (const row of rows) {
    const anchor = begin(row.held,row.origin,row.rate)
    require(row.originStamp===row.stamp && row.next>=row.stamp, 'Invalid frame ordering')
    const first = [position(anchor,row.stamp,false),position(anchor,row.stamp,true)]
    const next = [position(anchor,row.next,false),position(anchor,row.next,true)]
    require(first.every((value,i)=>close(value,row.first[i])) &&
      next.every((value,i)=>close(value,row.fresh[i])), 'Playback trace mismatch')
    if (row.stamp < row.origin) stale++
    if (first[0] < row.held) backwards++
    if (first[1] < row.held) guarded++
    if (row.next >= row.origin) fresh++
  }
  require([stale,backwards,guarded,fresh].every((v,i)=>v===[data.stale,data.backwards,data.guarded,data.fresh][i]),
    'Browser totals do not match')
  return {stale,backwards,guarded,fresh}
}

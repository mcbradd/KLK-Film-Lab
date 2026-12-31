const ms = x => Number(x.toFixed(2))
export async function run() {
  const data = await (await fetch(new URL('./trace.json', import.meta.url))).json()
  const trials = data.runs.map(t => {
    const rows = t.rows
    const steps = t.prep.steps
    const gaps = rows.slice(1).map((r, i) => ({from:ms(rows[i][3]), to:ms(r[3]), duration:ms(r[0]-rows[i][0])}))
    const late = gaps.filter(g => g.duration > 1000/24)
    const peak = list => Math.max(...list.map(g=>g.duration))
    if (!t.key[2] || t.prep.frame !== 0 || rows.at(-1)[3] !== 360 ||
        gaps.some(g => g.to < g.from) || steps.map(s=>s[0]).join() !== [t.first,66,156,300,0].join()) {
      throw Error('Invalid playback')
    }
    return {
      first:t.first, prepMS:ms(t.prep.total), readyMS:ms(t.prep.begin),
      firstPrimeMS:ms(steps[0][2]-steps[0][1]), submitMS:ms(steps.reduce((a,s)=>a+s[2]-s[1],0)),
      firstPlayMS:ms(rows[0][2]-t.key[0]), firstFrame:ms(rows[0][3]), endFrame:rows.at(-1)[3],
      playbackMS:ms(rows.at(-1)[2]-t.key[0]), callbacks:rows.length,
      openingPeakMS:peak(gaps.filter(g=>g.from<20)), laterPeakMS:peak(gaps.filter(g=>g.from>=20)),
      peakGapMS:peak(gaps), lateCount:late.length, late,
      maxRawFrame:ms(Math.max(...rows.map(r=>r[4])))
    }
  })
  return {build:data.sha,chrome:data.chrome,info:data.info,trials}
}

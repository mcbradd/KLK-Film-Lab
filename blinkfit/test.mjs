export async function run(){
  const rows=await fetch(new URL('./trace.json',import.meta.url)).then(r=>r.json())
  const blink=rows.filter(r=>r.frame===102)
  const unmatched=blink.filter(r=>r.gap||r.pigmented||r.pupil||r.behind!==r.visible)
  if(unmatched.length || blink.length!==12)throw new Error('Unexpected closure results')
  const views=[0,'direct',-40,40].map(angle=>{
    const samples=blink.filter(r=>r.angle===angle)
    return {angle,visible:samples.map(r=>r.visible),maxAheadMM:samples[0].maxAheadMM,maxSection:samples[0].maxSection}
  })
  const adjacent=rows.filter(r=>r.angle===0 && r.offsetMM===0).map(({frame,visible,pigmented,pupil})=>({frame,visible,pigmented,pupil}))
  return {frame:102,offsetsMM:[0,.4,.6],views,adjacent}
}

import {sample,triangles} from './strip.mjs'
import {run} from './test.mjs'

const data = run()
const slider = document.querySelector('#pose')
const canvas = document.querySelector('#plot')
const ctx = canvas.getContext('2d')
const table = document.querySelector('#rows')
const step = (canvas.width-50)/data.frames
const peak = Math.ceil(Math.max(...data.trace.map(r=>r.coarse))/10)*10

function strips(frame) {
  const {source,packet,corrected,rows} = sample(frame)
  const xs=source.filter((_,i)=>i%3===0),ys=source.filter((_,i)=>i%3===1)
  const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2
  const scale=Math.min(756/(Math.max(...xs)-Math.min(...xs)),219/(Math.max(...ys)-Math.min(...ys)))
  for(const [id,key,xyz,ink] of [['base','coarse',Array.from(packet.base,v=>v*.2),'#ffba80'],['fine','corrected',corrected,'#72e4c3']]) {
    const c=document.getElementById(id).getContext('2d')
    c.clearRect(0,0,840,272)
    const dots=[]
    for(const [i,t] of triangles.entries()) {
      const points=t.map(j=>[420+scale*(xyz[j*3]-cx),136-scale*(xyz[j*3+1]-cy)])
      c.beginPath()
      for(const [x,y] of points)c.lineTo(x,y)
      c.closePath()
      const narrow=rows[i].original<.04
      c.fillStyle=narrow?ink:ink+'28'
      c.strokeStyle=narrow?ink:ink+'a6'
      c.lineWidth=narrow?1.8:1.3
      c.fill();c.stroke()
      if (rows[i][key]/rows[i].original<1e-9) dots.push([0,1].map(k=>points.reduce((n,p)=>n+p[k],0)/3))
    }
    for(const [x,y] of dots) {
      c.beginPath();c.arc(x,y,4.4,0,2*Math.PI)
      c.fillStyle='#ff689d';c.fill()
    }
    c.canvas.dataset.collapsed=String(dots.length)
  }
  return rows
}

function draw() {
  const frame = Number(slider.value)
  document.querySelector('#frame').textContent = frame + ' / 63'
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.font = '22px system-ui'
  for (const tick of [0,peak/2,peak]) {
    const y = 176 - 152*tick/peak
    ctx.fillStyle = '#c7cdde'
    ctx.fillText(tick,8,y+7)
    ctx.fillStyle = '#47526a'
    ctx.fillRect(42,y,canvas.width-50,1)
  }
  for (const row of data.trace) {
    const x = 42 + step * row.frame
    if (frame === row.frame) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(x,10,step-1,180)
    }
    ctx.fillStyle = '#ffba80'
    const height = 152*row.coarse/peak
    ctx.fillRect(x+1,176-height,step-3,height)
    ctx.fillStyle = '#72e4c3'
    ctx.fillRect(x+1,174-152*row.corrected/peak,step-3,4)
  }
  const rows = strips(frame)
  const counts = ['coarse','corrected'].map(key => {
    const ratios = rows.map(r=>r[key]/r.original)
    return [
      ratios.filter(v=>v<.5 || v>1.5).length,
      ratios.filter(v=>v<1e-9).length,
      Math.max(...ratios.map(v=>Math.abs(1-v)*100)).toFixed(2)+'%',
      Math.max(...ratios.filter((v,i)=>rows[i].original<.04).map(v=>Math.abs(1-v)*100)).toFixed(2)+'%'
    ]
  })
  table.replaceChildren()
  for (const [i,label] of ['Warnings','Collapsed faces','Peak area error','Thin band peak'].entries()) {
    const row = table.insertRow()
    const heading = document.createElement('th')
    heading.scope = 'row'
    heading.textContent = label
    row.append(heading)
    for (const values of counts) row.insertCell().textContent = values[i]
  }
}
document.querySelector('#bytes').textContent =
  'Across 64 poses, the grid uses '+data.baseBytes.toLocaleString()+
  ' bytes. The mask and residuals add '+data.residualBytes.toLocaleString()+' bytes before compression.'
slider.addEventListener('input',draw)
canvas.addEventListener('click',event => {
  const x = event.offsetX * canvas.width / canvas.clientWidth
  slider.value = Math.floor((x-42)/step)
  draw()
})
draw()

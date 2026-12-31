import evidence from './samples.mjs'
const {rows}=evidence

export function mount(host){
 const peak=rows.reduce((best,r,i)=>r[2]>rows[best][2]?i:best,0)
 host.innerHTML=`
  <div class="jointHead"><strong>Sliding joint</strong><span>Collar space · mm</span></div>
  <svg viewBox="0 0 420 118" role="img" aria-label="Cutaway of the wing pin sliding inside the sleeve">
   <defs><pattern id="ticks" width="20" height="10" patternUnits="userSpaceOnUse"><path d="M0 0V9" stroke="#9c9ca2" stroke-width="2"/></pattern></defs>
   <path d="M20 26H400" stroke="#65656c"/>
   <rect x="20" y="26" width="381" height="10" fill="url(#ticks)"/>
   <g font-size="14" fill="#d5d4d0" text-anchor="middle"><text x="20" y="18">0</text><text x="120" y="18">5</text><text x="220" y="18">10</text><text x="320" y="18">15</text></g>
   <g data-part="tube" fill="#8ae2dd"><rect y="47" height="10"/><rect y="85" height="10"/><rect y="47" height="48" width="5"/></g>
   <rect data-part="rod" x="20" y="61" height="20" fill="#ff785d"/>
   <path data-part="measure" fill="none" stroke="#f2eee5" stroke-width="2"/>
  </svg>
  <div class="jointHead"><span style="color:#ff997d">Pin</span><strong data-part="read"></strong><span style="color:#8ae2dd">Sleeve</span></div>
  <label>Sampled pose <span data-part="frame"></span><input type="range" aria-label="Sampled pose" min="0" max="${rows.length-1}" value="${peak}"></label>
  <label>Length of each piece <span data-part="length"></span><input type="range" aria-label="Length of each piece" min="8.5" max="10.5" step="0.05" value="9.5"></label>
  <output aria-live="polite"></output>
  <small>Each step selects a measured pose. Sampling is denser near the turn. The drawing exaggerates thickness. Only 9.50 mm pieces were checked against the surrounding meshes.</small>`
 const [pose,length]=host.querySelectorAll('input')
 const part=k=>host.querySelector('[data-part="'+k+'"]')
 const tube=part('tube')
 function render(){
  const [f,,span]=rows[+pose.value],l=+length.value
  const overlap=2*l-span
  const x=20+20*l,y=20+20*(span-l)
  part('rod').setAttribute('width',l*20)
  tube.setAttribute('transform','translate('+y+' 0)')
  for(const r of Array.from(tube.children).slice(0,2))r.setAttribute('width',l*20)
  tube.lastElementChild.setAttribute('x',l*20-5)
  part('measure').setAttribute('d','M'+x+' 100v9H'+y+'v-9')
  part('frame').textContent='Frame '+Number(f.toFixed(6))
  part('length').textContent=l.toFixed(2)+' mm'
  pose.setAttribute('aria-valuetext',part('frame').textContent)
  length.setAttribute('aria-valuetext',part('length').textContent)
  part('read').textContent=Math.abs(overlap).toFixed(3)+(overlap>0?' overlap':' gap')
  const lost=rows.filter(r=>r[2]>=2*l).length
  host.querySelector('output').textContent=lost?lost+' of '+rows.length+' poses lose overlap.':'All '+rows.length+' poses retain overlap.'
 }
 host.oninput=render
 render()
}

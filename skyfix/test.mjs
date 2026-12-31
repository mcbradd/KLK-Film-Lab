import data from './samples.mjs'
export function run(){
 const {rows,captures,chrome}=data
 if(rows.length!==1456||captures.length!==6)throw Error('Grid')
 const directed=captures.filter(r=>r.view==='directed')
 const move=key=>directed.map(r=>Math.hypot(...r[key].map((v,i)=>v-directed[0][key][i])))
 const baseline=move('base'),trial=move('trial')
 const peakCountChange=Math.max(...rows.map(r=>Math.abs(r.onlyFeatured-r.native)))
 const alignment=rows.find(r=>r.frame===36&&r.yaw===null).worst
 if(alignment>1e-10||rows.some(r=>r.translationError>1e-10)||captures.some(r=>r.outsideStrong||r.view==='rear'&&r.strong))throw Error('Unexpected change')
 return {chrome,rows,captures,baseline,trial,peakCountChange,alignment}
}

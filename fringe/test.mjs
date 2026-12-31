import rows from './samples.mjs'
export function run(){
 const frames=[10,48,63]
 const yaws=[-60,-45,-30,-15,0,15,20,25,30,35,40,45,60]
 const methods=Object.keys(rows[0].methods)
 if(rows.length!==39)throw Error('Grid')
 const summary=Object.fromEntries(methods.map(k=>[k,[0,0,0,0]]))
 for(const [i,r] of rows.entries()){
  if(r.frame!==frames[Math.floor(i/13)]||r.yaw!==yaws[i%13])throw Error('Pose')
  if(r.frame===63&&(r.firstPortrait!==0||r.firstLid!==1181))throw Error('Blink')
  for(const method of methods){
   const a=r.methods[method]
   if(a.length!==4||a.some(v=>!Number.isInteger(v)||v<0)||a[0]+a[2]!==r.dark||a.reduce((x,y)=>x+y)!==r.firstPortrait)throw Error('Counts')
   a.forEach((v,j)=>summary[method][j]+=v)
  }
 }
 const totals=summary.maxRGB70
 if(totals[1]||totals[2]||totals[0]+totals[3]!==7747)throw Error('Color test')
 return {frames,yaws,pupilSamples:1181,portraitHits:7747,columns:['truePositive','falsePositive','falseNegative','trueNegative'],summary,rows}
}

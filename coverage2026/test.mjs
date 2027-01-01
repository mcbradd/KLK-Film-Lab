import {pupil,W,H,count} from './raster.mjs'
function check(cond,message){
  if(!cond)throw Error('Strand coverage: '+message)
}
export async function run(){
  const data=await (await fetch(new URL('result.json',import.meta.url))).json()
  const {modes,checks,hidden,trace,gpu}=data
  check(modes.join()==='center,msaa,filtered'&&trace.length===count*3,'measurement grid')
  check(checks.length===4&&checks.every(n=>n===trace.length),'reverse seeks')
  check(hidden.length===4&&hidden.every(n=>n===3),'hidden ribbons')
  const sums=modes.map(()=>[0,0,0,0])
  let peakLoss=0,netLoss=0
  trace.forEach(([angle,frame,visible,...rows],i)=>{
    check(angle===[-55,0,55][Math.floor(i/count)]&&frame===i%count,'pose '+i)
    let samples=0
    for(let y=.5;y<H;y++)for(let x=.5;x<W;x++)if(pupil(x,y,frame))samples++
    check(samples===visible&&rows.length===3,'visible pupil '+i)
    rows.forEach((row,j)=>{
      check(row.length===5&&row.every(x=>Number.isInteger(x)&&x>=0),'byte levels '+i)
      const [image,delta,region,net,peak]=row
      check(peak<=255&&image>=peak&&image<=W*H*peak&&image>0,'image '+i)
      check((frame===0?delta===0:delta>0)&&delta<=510*W*H,'adjacent pair '+i)
      check(net<=region&&region<=Math.min(image,visible*peak),'pupil '+i)
      for(let k=0;k<4;k++)sums[j][k]+=row[k]
    })
    if(rows[2][4]>rows[1][4])peakLoss++
    if(rows[2][3]>rows[1][3])netLoss++
  })
  check(peakLoss===70&&netLoss===28&&trace[43][5][4]===254,'failure cases')
  const expected=[[6495116,6759796,450084,59542],[2321361,3104129,143846,17196],[183570,214894,11815,4011]]
  check(JSON.stringify(sums)===JSON.stringify(expected),'recorded sums')
  if(gpu)check(gpu.draws===64&&gpu.ns.length===3&&gpu.ns.every(batch=>
    batch.length===12&&batch.every(x=>Number.isFinite(x)&&x>=0)),'GPU batches')
  return data
}

import {views,sightArea,last,sections,measure,depth} from './motion.mjs'

function check(ok,reason){if(!ok) throw Error(reason)}
const round=x=>+x.toFixed(6)

function trial(weight) {
  let smallest=Infinity, changedTop=0, reopened=0
  const closed=[]
  for(let i=0;i<=last*4;i++) {
    const f=i/4, pads=sections(f,weight), flat=sections(f,0)
    const m=measure(pads)
    for(const strip of pads) for(const [j,[x,a,b]] of strip.entries()) {
      check(a<b && (!j || strip[j-1][0]<x),'Inverted section')
    }
    check(JSON.stringify(pads.slice(1))===JSON.stringify(flat.slice(1)),'Lower pads moved')
    for(const [j,[x,a,b]] of pads[0].entries()) {
      const [u,v,w]=flat[0][j]
      changedTop=Math.max(changedTop,Math.abs(b-w))
      check(x===u && b===w && (Math.abs(x)<20 || a===v),'Mask leaked')
    }
    check(m.split>=0 && m.min>=-1e-9,'Overlap')
    smallest=Math.min(smallest,m.min)
    check(JSON.stringify(pads)===JSON.stringify(sections(last-f,weight)),'Asymmetric release')
    if(m.split===0 && m.gap===0) closed.push(f)
    if(f>28 && m.split>0 && m.gap>0) reopened++
  }
  const peak=sections(24,weight), profile=measure(peak)
  // At peak squeeze the x stations align. Integrate between x=-20 and x=20.
  const heights=peak[2].slice(0,21).map(([x,,y])=>peak[0][42+x][1]-y)
  const area=heights.slice(1).reduce((sum,h,i)=>sum+h+heights[i],0)
  check(reopened===80 && changedTop===0,'Release or upper edge')
  const sightMM2={}
  for(const [name,view] of Object.entries(views)){
    const area=sightArea(peak,view,8000)
    check(Math.abs(area-sightArea(peak,view,4000))<.001,'Ray sampling')
    sightMM2[name]=+area.toFixed(3)
  }
  check(sightMM2.front===round(area) && sightMM2.back===round(area) && sightMM2.oblique===0,'Sightline')
  return {weight,sightMM2,peakGapMM:round(profile.gap),peakAreaMM2:round(area),peakVoidMM3:round(area*depth),
    minClearanceMM:round(smallest),topChangeMM:changedTop,closedSamples:closed.length,
    firstClosed:closed[0]??null,lastClosed:closed.at(-1)??null,reopenedSamples:reopened}
}
export function run(){
  const trials=[0,.5,1].map(trial)
  check(trials[2].closedSamples===33 && trials[0].closedSamples===0,'Closure count')
  return {samples:193,depthMM:depth,trials}
}

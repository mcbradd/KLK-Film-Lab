import {pose,last,link,reach,widths,ankleHeight} from './motion.mjs'

const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
function check(ok,why){ if(!ok) throw Error(why) }
const near=(a,b)=>Math.abs(a-b)<1e-8
function trial(width,mode){
  const track=Array.from({length:last*4+1},(_,i)=>pose(i/4,width,mode))
  const bends=[], lift=[], slip=[]
  for(const [i,p] of track.entries()){
    check(JSON.stringify(pose((192-i)/4,width,mode))===JSON.stringify(track[192-i]),'Reverse seek')
    for(const leg of p.legs){
      const {hip,knee,ankle,target}=leg
      const l=length(hip,ankle)
      check(near(length(hip,knee),link)&&near(length(knee,ankle),link),'Link length')
      check(l<=reach+1e-8&&knee[2]>0,'Reach or bend')
      const gap=ankle[1]-ankleHeight, shift=Math.abs(ankle[0]-target)
      check(gap>=0 && near(gap,leg.lift) && near(shift,Math.abs(leg.slip)),'Sole')
      if(['cap','biased','anticipate'].includes(mode)) check(near(gap,0)&&near(shift,0),'Lost plant')
      bends.push(2*Math.acos(l/(2*link))*180/Math.PI)
      lift.push(gap)
      slip.push(shift)
    }
  }
  const x=track.map(p=>p.x)
  const difference=t=>t.slice(1).map((v,i)=>v-t[i])
  const speed=difference(track.map(p=>p.y))
  const metrics={
    slip_mm:Math.max(...slip),lift_mm:Math.max(...lift),min_bend_deg:Math.min(...bends),
    peak_drop_mm:Math.max(...track.map(p=>p.drop)),
    peak_step_mm:Math.max(...speed.map(Math.abs)),
    peak_second_difference_mm:Math.max(...difference(speed).map(Math.abs)),
    lateral_travel_mm:Math.max(...x)-Math.min(...x)
  }
  return Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,+v.toFixed(6)]))
}
export function run(){
  const result={}
  for(const width of widths){
    const t=result[width]={}
    for(const mode of ['clamp','cap','anticipate','average','biased']) t[mode]=trial(width,mode)
    check(t.clamp.lift_mm>t.average.lift_mm&&t.average.lift_mm>0,'Control failure')
    check(t.biased.peak_second_difference_mm<t.cap.peak_second_difference_mm,'Unexpected acceleration')
    check(t.biased.lateral_travel_mm===470,'Travel')
  }
  return result
}

export async function run(){
  const data=await (await fetch(new URL('./result.json',import.meta.url))).json()
  const {keys,player,curves,masterMatch}=data
  if(!masterMatch || keys.length!==9 || player.length!==28 || curves.length!==3)
    throw Error('Incomplete take')
  const groups={key:[],between:[],held:[]}
  let gainError=0
  player.forEach(([frame,...gains],index)=>{
    const right=keys.findIndex(([f])=>f>=frame)
    const a=keys[right<0 ? keys.length-1 : Math.max(0,right-1)]
    const b=right<0 ? a : keys[right]
    const t=a===b ? 0 : (frame-a[0])/(b[0]-a[0])
    const group=frame===b[0] ? 'key' : a===b ? 'held' : 'between'
    groups[group].push(index)
    gains.forEach((gain,c)=>{
      const expected=a[c+1]+t*(b[c+1]-a[c+1])
      gainError=Math.max(gainError,Math.abs(gain-expected))
    })
  })
  if(gainError>1e-12 || groups.key.length!==keys.length) throw Error('Player envelope mismatch')
  const channels=curves.map(({channel,bones,peakDegrees})=>{
    if(peakDegrees.length!==player.length || !peakDegrees.every(v=>Number.isFinite(v)&&v>=0))
      throw Error('Incomplete curve comparison')
    const peak=group=>+(Math.max(...groups[group].map(i=>peakDegrees[i]))*1e6).toFixed(3)
    return {channel,bones,keyMicrodegrees:peak('key'),betweenMicrodegrees:peak('between'),heldMicrodegrees:peak('held')}
  })
  return {keys:groups.key.length,between:groups.between.length,held:groups.held.length,
    gainError,channels,comparisons:player.length*channels.reduce((sum,c)=>sum+c.bones,0)}
}

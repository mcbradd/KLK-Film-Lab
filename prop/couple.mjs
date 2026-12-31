/** Pair the original performance and the motion prop on the source frame clock. */
export function couple(T,actor,prop){
 const drivers=[actor,prop].map(g=>{
  const mix=new T.AnimationMixer(g.scene)
  const actions=g.animations.map(clip=>{
    const a=mix.clipAction(clip)
    a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()
    return a
  })
  return time=>{
   for(const a of actions){a.paused=false;a.enabled=true}
   mix.setTime(time)
   g.scene.updateMatrixWorld(true)
  }
 })
 const materials=new Set()
 prop.scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))materials.add(m)})
 return frame=>{
  const f=T.MathUtils.clamp(frame,0,360)
  for(const apply of drivers)apply((f+1)/24)
  const alpha=1-T.MathUtils.smoothstep(f,64.5,68)
  prop.scene.visible=f<68
  for(const m of materials){
    const blend=alpha>0&&alpha<1
    if(m.transparent!==blend){m.transparent=blend;m.needsUpdate=true}
    m.opacity=alpha
  }
 }
}

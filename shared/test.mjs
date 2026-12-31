export async function run() {
  const {edit,casts}=await (await fetch(new URL('./trace.json',import.meta.url))).json()
  return {
    sharedInstances:edit.sharedInstances,vertex:edit.vertex,reverted:edit.reverted,
    maxOtherMM:Math.max(...edit.poses.map(p=>p.otherMM)),
    identicalHeadPositions:new Set(casts.map(c=>c.headDigest)).size===1,
    maxPoseMM:Math.max(...casts.map(c=>c.maxPoseMM)),
    maxJointMM:Math.max(...casts.map(c=>c.maxJointMM)),
    looks:casts.map(c=>{
      const pose=edit.poses.find(p=>p.look===c.look)
      return {name:c.look,frame:pose.frame,tipMM:pose.tipMM,exportedMM:c.exportedMM,
        meshes:c.meshCount,joints:c.joints,changedPositions:c.splitVertices,
        attributes:c.changedAttributes,unchangedMotion:c.motionUnchanged,reopened:c.reopened,poseChecks:c.poseChecks}
    })
  }
}

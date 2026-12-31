import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const model = new URL('../../.dcc/movie/r06/tripo/Lead.glb', import.meta.url)


function readLids() {
  const file = readFileSync(model)
  const sha256 = createHash('sha256').update(file).digest('hex')
  assert.equal(sha256, '7cbf9fa56b160e9d2d6db5af0505e09fa8d61e2a46d00fd2e80e51877bc398cc')
  const length = file.readUInt32LE(12)
  const doc = JSON.parse(file.toString('utf8', 20, 20 + length))
  function data(id) {
    const a = doc.accessors[id]
    const view = doc.bufferViews[a.bufferView]
    const offset = file.byteOffset + 28 + length + view.byteOffset + (a.byteOffset ?? 0)
    const type = a.componentType === 5121 ? Uint8Array : Float32Array
    const size = {SCALAR:1, VEC3:3, VEC4:4, MAT4:16}[a.type]
    return new type(file.buffer, offset, size * a.count)
  }
  const eye = doc.nodes.find(n => n.name === 'Shared | Gaze')
  const skin = doc.skins[eye.skin]
  const attr = doc.meshes[eye.mesh].primitives[0].attributes
  const positions = data(attr.POSITION)
  const joints = data(attr.JOINTS_0)
  const weights = data(attr.WEIGHTS_0)
  const binds = data(skin.inverseBindMatrices)
  const action = doc.animations[0]
  function track(name) {
    const node = doc.nodes.findIndex(n => n.name === name)
    const joint = skin.joints.indexOf(node)
    const channel = action.channels.find(c => c.target.node === node && c.target.path === 'translation')
    const sampler = action.samplers[channel.sampler]
    const keys = data(sampler.output)
    const times = data(sampler.input)
    assert.equal(times.length, 361)
    // The pinned rig has a uniform upright bind and fixed lid rotations.
    const scale = 1 / binds[joint * 16 + 5]
    const travel = Array.from(times, (t, f) => {
      assert.equal(Math.round(24 * t), f + 1)
      return 1000 * scale * (keys[3 * f + 1] - doc.nodes[node].translation[1])
    })
    return {joint, travel}
  }
  const upper = track('Face.Upper')
  const lower = track('Face.Lower')
  const pairs = []
  // expression.py writes 85 columns per eye, with 39 glass, 9 upper
  // and 6 lower samples per column. The lower row is reversed.
  for (const base of [0, 4590]) {
    for (let i = 0; i < 85; i++) {
      const u = base + 3315 + 9 * i
      const l = base + 4080 + 6 * i + 5
      assert.equal(positions[3 * u], positions[3 * l])
      function weight(v, joint) {
        for (let k = 4 * v; k < 4 * v + 4; k++) {
          if (joints[k] === joint) return weights[k]
        }
        return 0
      }
      pairs.push({
        gap:1000 * (positions[3 * u + 1] - positions[3 * l + 1]),
        u:weight(u, upper.joint), l:weight(l, lower.joint)
      })
    }
  }
  return {sha256, pairs, upper, lower}
}

import {writeFileSync} from 'node:fs'
writeFileSync(new URL('./input.mjs', import.meta.url), 'export default ' + JSON.stringify(readLids()) + '\n')

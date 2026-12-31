const sections = 96
const trails = 16
const radius = 0.04
const tau = Math.PI * 2

// A held pose with analytic tangents and perpendicular frames.
function samples() {
  const points = []
  for (let trail = 0; trail < trails; trail++) {
    for (let i = 0; i < sections; i++) {
      const angle = 3 * i / (sections - 1) + trail * tau / trails
      const x = Math.cos(angle)
      const z = Math.sin(angle)
      const slope = 0.35 / Math.hypot(1, 0.35)
      points.push({
        center: [x, angle * 0.35, z],
        tangent: [-z, 0.35, x],
        normal: [x, 0, z],
        binormal: [z * slope, -1 / Math.hypot(1, 0.35), -x * slope]
      })
    }
  }
  return points
}

function measure(points, sides) {
  const ribbon = sides === 2
  const positions = new Float32Array(points.length * sides * 3)
  const circle = Array.from({ length: sides }, (_, i) => [
    Math.cos(i * tau / sides), Math.sin(i * tau / sides)
  ])
  function build(degrees) {
    const angle = (degrees % 360) * tau / 360
    const x = Math.cos(angle)
    const z = Math.sin(angle)
    let offset = 0
    for (const point of points) {
      const {center, tangent, normal, binormal} = point
      if (ribbon) {
        // Orthographic view direction crossed with the path tangent.
        const a = -z * tangent[1]
        const b = z * tangent[0] - x * tangent[2]
        const c = x * tangent[1]
        const scale = radius / Math.hypot(a, b, c)
        for (let sign = -1; sign <= 1; sign += 2) {
          positions[offset++] = center[0] + sign * a * scale
          positions[offset++] = center[1] + sign * b * scale
          positions[offset++] = center[2] + sign * c * scale
        }
      } else {
        for (const [cos, sin] of circle) {
          for (let axis = 0; axis < 3; axis++) {
            positions[offset++] = center[axis] + radius * (normal[axis] * cos + binormal[axis] * sin)
          }
        }
      }
    }
  }

  build(0)
  const reference = positions.slice()
  let maxDrift = 0
  let maxRadiusError = 0
  for (let angle = 0; angle <= 360; angle++) {
    build(angle)
    for (let i = 0; i < positions.length; i += 3) {
      const center = points[Math.floor(i / (3 * sides))].center
      const endOfRing = (i + 3) % (3 * sides) === 0
      const next = endOfRing ? i + 3 - 3 * sides : i + 3
      let displacement = 0
      let midpointRadius = 0
      for (let axis = 0; axis < 3; axis++) {
        displacement += (positions[i + axis] - reference[i + axis]) ** 2
        midpointRadius += ((positions[i + axis] + positions[next + axis]) / 2 - center[axis]) ** 2
      }
      maxDrift = Math.max(maxDrift, Math.sqrt(displacement))
      maxRadiusError = Math.max(maxRadiusError, Math.abs(radius - Math.sqrt(midpointRadius)))
    }
  }
  if (!positions.every((v, i) => v === reference[i])) throw new Error("Orbit failed to close")
  const timings = []
  for (let batch = 0; batch < 25; batch++) {
    const start = performance.now()
    for (let i = 0; i < 40; i++) build(i * 9)
    if (batch >= 4) timings.push((performance.now() - start) / 40)
  }
  timings.sort((a, b) => a - b)
  return {
    vertices: positions.length / 3,
    triangles: 2 * trails * (sections - 1) * (ribbon ? 1 : sides),
    positionBytes: positions.byteLength,
    maxOrbitDriftMm: maxDrift * 1000,
    maxEdgeMidpointRadiusErrorMm: maxRadiusError * 1000,
    medianCpuBuildMs: timings[10],
    p95CpuBuildMs: timings[19]
  }
}

export function run() {
  const points = samples()
  return {
    runtime: globalThis.process?.version ?? navigator.userAgent,
    trails, sections, radiusMm: radius * 1000, orbitStepDegrees: 1,
    ribbon: measure(points, 2),
    tube8: measure(points, 8),
    tube12: measure(points, 12)
  }
}

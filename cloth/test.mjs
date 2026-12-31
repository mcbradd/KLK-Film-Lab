/* Synthetic 2D section through a translating round collider. Lengths in mm. */
function inputs() {
  let seed = 42;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({length: 8192}, (_, index) => {
    const radius = index % 2 ? 8 : 60;
    const angle = random() * 2 * Math.PI;
    const x = -radius * (1.01 + random() * 3);
    const y = radius * (random() * 3 - 1.5);
    const length = random() * 100;
    return {radius, x, y, dx: length * Math.cos(angle), dy: length * Math.sin(angle)};
  });
}

// Return the first detected fraction of a frame, or -1 for no contact.
function sampled(count) {
  return ({x, y, dx, dy, radius}) => {
    for (let i = 1; i <= count; i++) {
      const time = i / count;
      const px = x + dx * time;
      const py = y + dy * time;
      if (px * px + py * py <= radius * radius) return time;
    }
    return -1;
  };
}

function swept({x, y, dx, dy, radius}) {
  const a = dx * dx + dy * dy;
  const b = x * dx + y * dy;
  const c = x * x + y * y - radius * radius;
  const discriminant = b * b - a * c;
  if (b >= 0 || discriminant < 0) return -1;
  const time = c / (Math.sqrt(discriminant) - b);
  return time <= 1 ? time : -1;
}

function errors(cases, detect) {
  const metrics = {cases: cases.length, contacts: 0, missed: 0, falseHits: 0,
    missedWithClearEndpoint: 0, maxMissDepthMm: 0, maxDetectedDepthMm: 0};
  for (const item of cases) {
    const {x, y, dx, dy, radius} = item;
    const time = detect(item);
    const speed = Math.hypot(dx, dy);
    const closest = speed ? Math.max(0, Math.min(1, -(x * dx + y * dy) / speed ** 2)) : 0;
    const depth = radius - Math.hypot(x + dx * closest, y + dy * closest);
    if (depth < 0) {
      if (time >= 0) metrics.falseHits++;
      continue;
    }
    metrics.contacts++;
    if (time < 0) {
      metrics.missed++;
      if (Math.hypot(x + dx, y + dy) > radius) metrics.missedWithClearEndpoint++;
      metrics.maxMissDepthMm = Math.max(metrics.maxMissDepthMm, depth);
    } else {
      const overlap = radius - Math.hypot(x + dx * time, y + dy * time);
      metrics.maxDetectedDepthMm = Math.max(metrics.maxDetectedDepthMm, overlap);
    }
  }
  return metrics;
}

export function run() {
  const cases = inputs();
  const results = {};
  for (const [name, detect] of Object.entries({endpoint: sampled(1), fourSamples: sampled(4), swept})) {
    const timings = [];
    let checksum = 0;
    for (let trial = -5; trial < 21; trial++) {
      const start = performance.now();
      for (let repeat = 0; repeat < 64; repeat++) {
        for (const item of cases) checksum += detect(item);
      }
      if (trial >= 0) timings.push((performance.now() - start) * 1e6 / (64 * cases.length));
    }
    timings.sort((a, b) => a - b);
    results[name] = {medianNsPerQuery: timings[10], checksum,
      thin: errors(cases.filter(item => item.radius === 8), detect),
      wide: errors(cases.filter(item => item.radius === 60), detect)};
  }
  return {runtime: globalThis.process?.version ?? navigator.userAgent, seed: 42, results};
}

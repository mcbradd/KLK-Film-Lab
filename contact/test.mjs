// Original planar motion in millimetres. The right wrist follows a rotating
// left cuff. The grip is 75 mm from the wrist along the hand's local X axis.
const grip = 75;
const samples = 240;
const rotate = (length, angle) => [length * Math.cos(angle), length * Math.sin(angle)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1]];
const distance = (a, b) => Math.hypot(...subtract(a, b));

function solve(target, upper, lower) {
  const radius = Math.hypot(...target);
  const reach = Math.max(Math.abs(upper - lower), Math.min(upper + lower, radius));
  const aim = Math.atan2(target[1], target[0]);
  const along = (reach ** 2 + upper ** 2 - lower ** 2) / (2 * reach);
  const across = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const elbow = add(rotate(along, aim), rotate(across, aim + Math.PI / 2));
  const forearm = subtract(rotate(reach, aim), elbow);
  return [Math.atan2(elbow[1], elbow[0]), Math.atan2(forearm[1], forearm[0])];
}

function motion(shift) {
  return Array.from({length: samples}, (_, index) => {
    const t = 2 * Math.PI * index / samples;
    const angle = 0.65 * Math.sin(t);
    const cuff = [350 + shift + 85 * Math.sin(t), 110 + 55 * Math.cos(t)];
    const contact = add(cuff, rotate(35, angle));
    const offset = rotate(grip, angle);
    const wrist = subtract(contact, offset);
    return {contact, offset, wrist, source: solve(wrist, 310, 265)};
  });
}

function measure(frames, chooseAngles) {
  let total = 0, peak = 0, excess = 0, unreachable = 0, boneError = 0;
  function evaluate(frame) {
    const [a, b] = chooseAngles(frame);
    const elbow = rotate(280, a);
    const wrist = add(elbow, rotate(240, b));
    const error = distance(add(wrist, frame.offset), frame.contact);
    boneError = Math.max(boneError, Math.abs(Math.hypot(...elbow) - 280),
      Math.abs(distance(elbow, wrist) - 240));
    return error;
  }
  for (const frame of frames) {
    const error = evaluate(frame);
    const shortfall = Math.max(0, Math.hypot(...frame.wrist) - 520);
    if (shortfall > 0) unreachable++;
    total += error;
    peak = Math.max(peak, error);
    excess = Math.max(excess, error - shortfall);
  }
  const timings = [];
  let checksum = 0;
  for (let batch = 0; batch < 12; batch++) {
    const start = performance.now();
    for (let pass = 0; pass < 100; pass++) {
      for (const frame of frames) checksum += evaluate(frame);
    }
    if (batch >= 3) timings.push((performance.now() - start) * 10 / samples);
  }
  if (!Number.isFinite(checksum)) throw new Error("Invalid pose");
  timings.sort((a, b) => a - b);
  return {meanMm: total / samples, peakMm: peak, peakAboveReachLimitMm: excess,
    unreachable, maxBoneErrorMm: boneError, medianMicroseconds: timings[4]};
}

export function run() {
  const frames = motion(0);
  const lock = frame => solve(frame.wrist, 280, 240);
  const fixedOffset = frames[0].offset;
  const result = {
    frames: samples,
    copiedAngles: measure(frames, frame => frame.source),
    fixedWorldOffset: measure(frames, frame => solve(subtract(frame.contact, fixedOffset), 280, 240)),
    rotatingGrip: measure(frames, lock),
    overreach: measure(motion(170), lock)
  };
  if (result.rotatingGrip.peakMm > 1e-6 || result.overreach.unreachable === 0 ||
      result.overreach.peakAboveReachLimitMm > 1e-6) throw new Error("Contact regression");
  return result;
}

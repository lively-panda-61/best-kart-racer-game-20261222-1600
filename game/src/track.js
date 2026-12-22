// Prism Coast circuit geometry: a closed Catmull-Rom spline sampled into a
// centreline, plus a crystal-gate shortcut chord that maps back onto the
// main progress window so cutting it is a real, learnable gain.
export const WORLD = { width: 4200, height: 2850 };
export const ROAD_HALF_WIDTH = 86;

const CONTROL_POINTS = [
  [700, 1580], [1250, 1580], [1750, 1500], [2150, 1280], [2280, 950],
  [2050, 700], [2250, 430], [1950, 240], [1500, 300], [1250, 545],
  [900, 430], [650, 220], [350, 380], [300, 750], [520, 980],
  [420, 1280], [520, 1520],
].map(([x, y]) => [x * 1.5, y * 1.5]);

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const perSegment = 40;
  const samples = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, angle: 0, curvature: 0 });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 6 + samples.length) % samples.length];
    const next = samples[(i + 6) % samples.length];
    let d = next.angle - prev.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curvature = d;
  }
  const indexNear = (x, y) => {
    let best = 0, bestD = Infinity;
    samples.forEach((s, i) => { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bestD) { bestD = d; best = i; } });
    return best;
  };
  // Shortcut: crystal gate chord skipping the inland dip between the two
  // northern bends. Narrower than the road and lined with slow crystal sand
  // at its edges, so it rewards commitment rather than being free.
  const fromIndex = indexNear(2340, 472);
  const toIndex = indexNear(1320, 667);
  const shortcut = {
    fromIndex, toIndex,
    ax: samples[fromIndex].x, ay: samples[fromIndex].y,
    bx: samples[toIndex].x, by: samples[toIndex].y,
    halfWidth: 52,
  };
  const itemRows = [0.10, 0.30, 0.52, 0.72, 0.90].map(f => Math.floor(f * samples.length));
  const boostPads = [0.20, 0.45, 0.66, 0.97].map(f => Math.floor(f * samples.length));
  return { samples, length, shortcut, itemRows, boostPads, startIndex: indexNear(2050, 2350) };
}

export function nearestOnTrack(track, x, y, hintIndex = 0) {
  const n = track.samples.length;
  hintIndex = ((Math.round(hintIndex) % n) + n) % n;
  let best = hintIndex, bestD = Infinity;
  // Local window search around the last known index keeps progress stable
  // where the circuit passes near itself; a full search is the fallback.
  for (let off = -70; off <= 90; off++) {
    const i = ((hintIndex + off) % n + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 420 * 420) {
    for (let i = 0; i < n; i += 2) {
      const s = track.samples[i];
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  const cx = ax + dx * t, cy = ay + dy * t;
  return { distance: Math.hypot(px - cx, py - cy), t };
}

export function shortcutProgress(track, t) {
  const { fromIndex, toIndex } = track.shortcut;
  const span = toIndex > fromIndex ? toIndex - fromIndex : toIndex - fromIndex + track.samples.length;
  return fromIndex + span * t;
}

// What the kart is driving on, and the progress index that surface implies.
export function surfaceAt(track, x, y, hintIndex = 0) {
  const near = nearestOnTrack(track, x, y, hintIndex);
  const sc = track.shortcut;
  const cut = distanceToSegment(x, y, sc.ax, sc.ay, sc.bx, sc.by);
  if (cut.distance < sc.halfWidth && cut.distance < near.distance) {
    return { kind: 'shortcut', index: shortcutProgress(track, cut.t) % track.samples.length, distance: cut.distance };
  }
  if (near.distance <= ROAD_HALF_WIDTH) return { kind: 'road', index: near.index, distance: near.distance };
  if (near.distance <= ROAD_HALF_WIDTH + 26) return { kind: 'shoulder', index: near.index, distance: near.distance };
  return { kind: 'offtrack', index: near.index, distance: near.distance };
}

export function pointAtIndex(track, index, lateralOffset = 0) {
  const n = track.samples.length;
  const i = ((Math.round(index) % n) + n) % n;
  const s = track.samples[i];
  const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
  return { x: s.x + nx * lateralOffset, y: s.y + ny * lateralOffset, angle: s.angle };
}

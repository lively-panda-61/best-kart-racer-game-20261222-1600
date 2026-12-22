// Race bookkeeping: progress unwrap across the start line, laps, ranking.
export function rankKarts(karts) {
  return [...karts].sort((a, b) => b.totalProgress - a.totalProgress);
}

export function lapFromProgress(totalProgress, samplesPerLap, totalLaps) {
  const lap = Math.floor(Math.max(0, totalProgress) / samplesPerLap) + 1;
  return Math.min(totalLaps, lap);
}

// Fold a raw centreline index into a continuous total: crossing the start
// line forward adds a lap of samples, crossing it backward removes one.
export function unwrapProgress(kart, index, samplesPerLap) {
  let delta = index - kart.lastIndex;
  if (delta < -samplesPerLap / 2) delta += samplesPerLap;
  if (delta > samplesPerLap / 2) delta -= samplesPerLap;
  kart.totalProgress += delta;
  kart.lastIndex = index;
  return kart.totalProgress;
}

export function ordinal(n) {
  const suffix = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
}

export function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

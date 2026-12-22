// Items: a boost, a homing seeker orb, a prism peel hazard and a shield.
// The roll is position-weighted so trailing karts get comeback tools while
// the leader mostly draws defence — races stay undecided until the line.
export const ITEM_TYPES = ['boost', 'seeker', 'peel', 'shield'];

export const ITEM_INFO = {
  boost: { name: 'Sunfruit Boost', short: 'BOOST', colour: '#ffb02e' },
  seeker: { name: 'Seeker Orb', short: 'SEEKER', colour: '#ff4d7e' },
  peel: { name: 'Prism Peel', short: 'PEEL', colour: '#ffe94d' },
  shield: { name: 'Tide Shield', short: 'SHIELD', colour: '#3fd2ff' },
};

export function rollItem(position, fieldSize, randomValue) {
  const trailing = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1); // 0 leader, 1 last
  const weights = {
    boost: 0.10 + 0.42 * trailing,
    seeker: 0.16 + 0.26 * trailing,
    peel: 0.42 - 0.24 * trailing,
    shield: 0.32 - 0.12 * trailing,
  };
  let r = randomValue * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const type of ITEM_TYPES) {
    r -= weights[type];
    if (r <= 0) return type;
  }
  return 'shield';
}

// A seeker orb steers toward its target with a capped turn rate, so a sharp
// drift or a shield can still save the kart ahead.
export function stepSeekerOrb(orb, target, dt) {
  if (target) {
    const wanted = Math.atan2(target.y - orb.y, target.x - orb.x);
    let diff = wanted - orb.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    orb.angle += Math.max(-2.5 * dt, Math.min(2.5 * dt, diff));
  }
  orb.x += Math.cos(orb.angle) * orb.speed * dt;
  orb.y += Math.sin(orb.angle) * orb.speed * dt;
  orb.life -= dt;
  return orb;
}

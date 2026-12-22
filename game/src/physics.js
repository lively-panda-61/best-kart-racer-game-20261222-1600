// Arcade kart physics: velocity is split into forward and lateral parts so
// grip, drift and boost each read clearly. Drift is intentional — hold it
// through a turn to charge, release for a tiered boost.
export function createKart({ x = 0, y = 0, angle = 0 } = {}) {
  return {
    x, y, angle, vx: 0, vy: 0, speed: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftTime: 0,
    boostTime: 0, boostPower: 0, spinTime: 0, shieldTime: 0,
    item: null, itemCooldown: 0,
  };
}

export function startDriftCharge(kart) {
  kart.drifting = true;
  kart.driftTime = 0;
  kart.driftCharge = 0;
}

export function applyBoost(kart, seconds, power = 1) {
  kart.boostTime = Math.max(kart.boostTime, seconds);
  kart.boostPower = Math.max(kart.boostPower, power);
}

// One hit, one spin: a shield eats the hit instead. Returns true if it spun.
export function applySpinHit(kart) {
  if (kart.shieldTime > 0) { kart.shieldTime = 0; return false; }
  if (kart.spinTime > 0) return false;
  kart.spinTime = 1.15;
  kart.drifting = false;
  kart.driftCharge = 0;
  return true;
}

export function stepKart(kart, input, dt, surface) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let forward = kart.vx * fx + kart.vy * fy;
  let lateral = -kart.vx * fy + kart.vy * fx;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += dt * 11 * Math.min(1, kart.spinTime);
    forward *= Math.exp(-2.6 * dt);
    lateral *= Math.exp(-2.6 * dt);
  } else {
    const boosting = kart.boostTime > 0;
    if (boosting) kart.boostTime -= dt;
    const maxSpeed = surface.maxSpeed + (boosting ? 190 * kart.boostPower : 0);
    const accel = boosting ? 520 : 330;
    if (input.throttle > 0) forward += accel * input.throttle * dt * (forward < maxSpeed ? 1 : 0.15);
    if (input.throttle < 0) forward += (forward > 12 ? -560 : -210) * dt;
    forward -= forward * (input.throttle === 0 ? 0.55 : 0.16) * dt;
    if (forward > maxSpeed) forward = Math.max(maxSpeed, forward - 260 * dt);
    forward = Math.max(-150, forward);

    const speedFactor = Math.min(1, Math.abs(forward) / 240);
    const wantDrift = input.drift && Math.abs(forward) > 215 && input.steer !== 0;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(input.steer);
      kart.driftTime = 0;
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!input.drift || Math.abs(forward) < 130) {
        // Release: tiered boost from the charge built in the turn.
        if (kart.driftCharge >= 2) applyBoost(kart, 1.35, 1.25);
        else if (kart.driftCharge >= 1) applyBoost(kart, 0.8, 1);
        kart.drifting = false;
        kart.driftCharge = 0;
        kart.driftTime = 0;
      } else {
        kart.driftTime += dt;
        kart.driftCharge = kart.driftTime > 1.55 ? 2 : kart.driftTime > 0.72 ? 1 : 0;
        const steerInto = input.steer * kart.driftDir;
        kart.angle += kart.driftDir * (1.55 + 0.75 * Math.max(-1, Math.min(1, steerInto))) * speedFactor * dt;
      }
    }
    if (!kart.drifting) {
      kart.angle += input.steer * 2.35 * speedFactor * Math.sign(forward || 1) * dt;
    }
  }

  const gripRate = kart.drifting ? 1.9 : 9.5 * surface.grip;
  lateral *= Math.exp(-gripRate * dt);
  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * forward - nfy * lateral;
  kart.vy = nfy * forward + nfx * lateral;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = forward;
  if (kart.shieldTime > 0) kart.shieldTime -= dt;
  if (kart.itemCooldown > 0) kart.itemCooldown -= dt;
  return kart;
}

export function resolveKartCollision(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = 46;
  if (dist === 0 || dist >= minDist) return false;
  const push = (minDist - dist) / 2;
  const nx = dx / dist, ny = dy / dist;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    a.vx += nx * rel * 0.42; a.vy += ny * rel * 0.42;
    b.vx -= nx * rel * 0.42; b.vy -= ny * rel * 0.42;
  }
  return true;
}

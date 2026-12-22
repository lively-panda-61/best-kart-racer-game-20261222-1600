// AI drivers: each follows the racing line with its own lateral offset and
// skill, brakes for curvature ahead, drifts the long bends, dodges peels it
// can see, and uses items with a human-ish delay. Mild rubber-banding keeps
// the pack in sight without deciding the race for anyone.
import { pointAtIndex } from './track.js';

export function makeAiDriver(skill, laneOffset) {
  return { skill, laneOffset, itemTimer: 1 + Math.random() * 2, wobble: Math.random() * Math.PI * 2 };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function aiInput(track, kart, driver, hazards, playerProgress, time) {
  const lookAhead = 26 + Math.abs(kart.speed) * 0.055;
  const lane = driver.laneOffset + Math.sin(time * 0.35 + driver.wobble) * 14;
  const target = pointAtIndex(track, kart.lastIndex + lookAhead, lane);
  let tx = target.x, ty = target.y;
  for (const hazard of hazards) {
    const dx = hazard.x - kart.x, dy = hazard.y - kart.y;
    const dist = Math.hypot(dx, dy);
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (dist < 150 && ahead > 20) {
      const side = Math.sign(-dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle)) || 1;
      tx += -Math.sin(kart.angle) * -side * 90;
      ty += Math.cos(kart.angle) * -side * 90;
    }
  }
  const wanted = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = angleDiff(wanted, kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const n = track.samples.length;
  let bend = 0;
  for (let i = 8; i < 46; i += 6) {
    bend = Math.max(bend, Math.abs(track.samples[((Math.floor(kart.lastIndex + i) % n) + n) % n].curvature));
  }
  const gap = playerProgress - kart.totalProgress;
  const rubberBand = Math.max(-0.045, Math.min(0.06, gap * 0.00012));
  const cornerSpeed = 470 - Math.min(215, bend * 330);
  const targetSpeed = cornerSpeed * (0.90 + driver.skill * 0.13 + rubberBand);
  const throttle = kart.speed < targetSpeed ? 1 : kart.speed > targetSpeed + 55 ? -0.35 : 0.25;
  const drift = Math.abs(diff) > 0.42 && kart.speed > 285 && bend > 0.34;
  return { throttle, steer, drift };
}

export function aiWantsItem(driver, kart, dt) {
  if (!kart.item) return false;
  driver.itemTimer -= dt;
  if (driver.itemTimer > 0) return false;
  driver.itemTimer = 1.6 + Math.random() * 2.6;
  return true;
}

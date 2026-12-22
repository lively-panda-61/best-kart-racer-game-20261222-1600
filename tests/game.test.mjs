import assert from 'node:assert/strict';
import { buildTrack, nearestOnTrack, surfaceAt, shortcutProgress } from '../game/src/track.js';
import { createKart, stepKart, applySpinHit, startDriftCharge } from '../game/src/physics.js';
import { rollItem, ITEM_TYPES } from '../game/src/items.js';
import { rankKarts, lapFromProgress } from '../game/src/race.js';

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

const track = buildTrack();

check('track is a closed sampled loop with a start line', () => {
  assert.ok(track.samples.length > 400);
  assert.ok(track.length > 4000);
  const first = track.samples[0], last = track.samples[track.samples.length - 1];
  assert.ok(Math.hypot(first.x - last.x, first.y - last.y) < 80);
});

check('nearestOnTrack finds the start straight', () => {
  const s = track.samples[10];
  const hit = nearestOnTrack(track, s.x, s.y, 0);
  assert.ok(hit.distance < 2);
  assert.ok(Math.abs(hit.index - 10) <= 2);
});

check('nearestOnTrack accepts fractional shortcut progress hints', () => {
  const s = track.samples[350];
  const hit = nearestOnTrack(track, s.x, s.y, 349.6);
  assert.ok(hit.distance < 2);
});

check('surfaceAt: centre is road, far away is off-track', () => {
  const s = track.samples[100];
  assert.equal(surfaceAt(track, s.x, s.y, 100).kind, 'road');
  assert.equal(surfaceAt(track, s.x + 900, s.y + 900, 100).kind, 'offtrack');
});

check('shortcut maps onto a forward progress window', () => {
  const mid = shortcutProgress(track, 0.5);
  assert.ok(mid > track.shortcut.fromIndex);
  assert.ok(mid < track.shortcut.toIndex);
});

check('kart accelerates forward and steering turns it', () => {
  const k = createKart({ x: 0, y: 0, angle: 0 });
  for (let i = 0; i < 120; i++) stepKart(k, { throttle: 1, steer: 0, drift: false }, 1 / 60, { grip: 1, maxSpeed: 430 });
  assert.ok(k.speed > 250, `speed ${k.speed}`);
  const before = k.angle;
  for (let i = 0; i < 30; i++) stepKart(k, { throttle: 1, steer: 1, drift: false }, 1 / 60, { grip: 1, maxSpeed: 430 });
  assert.ok(k.angle > before + 0.2);
});

check('off-track surface caps speed below road speed', () => {
  const road = createKart({ x: 0, y: 0, angle: 0 });
  const grass = createKart({ x: 0, y: 0, angle: 0 });
  for (let i = 0; i < 240; i++) {
    stepKart(road, { throttle: 1, steer: 0, drift: false }, 1 / 60, { grip: 1, maxSpeed: 430 });
    stepKart(grass, { throttle: 1, steer: 0, drift: false }, 1 / 60, { grip: 0.55, maxSpeed: 190 });
  }
  assert.ok(grass.speed < road.speed * 0.6);
});

check('drift charge builds tiers and release grants boost', () => {
  const k = createKart({ x: 0, y: 0, angle: 0 });
  k.speed = 380; k.vx = 380;
  startDriftCharge(k);
  for (let i = 0; i < 90; i++) stepKart(k, { throttle: 1, steer: 1, drift: true }, 1 / 60, { grip: 1, maxSpeed: 430 });
  assert.ok(k.driftCharge >= 1, `charge ${k.driftCharge}`);
  stepKart(k, { throttle: 1, steer: 0, drift: false }, 1 / 60, { grip: 1, maxSpeed: 430 });
  assert.ok(k.boostTime > 0, 'boost after drift release');
});

check('a hit spins the kart exactly once and shield blocks it', () => {
  const k = createKart({ x: 0, y: 0, angle: 0 });
  assert.equal(applySpinHit(k), true);
  assert.ok(k.spinTime > 0);
  const shielded = createKart({ x: 0, y: 0, angle: 0 });
  shielded.shieldTime = 3;
  assert.equal(applySpinHit(shielded), false);
  assert.equal(shielded.spinTime, 0);
  assert.equal(shielded.shieldTime, 0);
});

check('item roll favours comeback items for trailing karts', () => {
  assert.deepEqual([...ITEM_TYPES].sort(), ['boost', 'peel', 'seeker', 'shield']);
  let leaderBoosts = 0, trailerBoosts = 0;
  for (let i = 0; i < 4000; i++) {
    const r = (i * 0.6180339887) % 1;
    if (rollItem(1, 8, r) === 'boost') leaderBoosts++;
    if (rollItem(8, 8, r) === 'boost') trailerBoosts++;
  }
  assert.ok(trailerBoosts > leaderBoosts * 1.8, `${trailerBoosts} vs ${leaderBoosts}`);
});

check('ranking orders by total progress, lap derives from progress', () => {
  const karts = [{ id: 'a', totalProgress: 10 }, { id: 'b', totalProgress: 900 }, { id: 'c', totalProgress: 500 }];
  assert.deepEqual(rankKarts(karts).map(k => k.id), ['b', 'c', 'a']);
  assert.equal(lapFromProgress(0, 600, 3), 1);
  assert.equal(lapFromProgress(650, 600, 3), 2);
  assert.equal(lapFromProgress(99999, 600, 3), 3);
});

console.log(`\n${passed} tests passed`);

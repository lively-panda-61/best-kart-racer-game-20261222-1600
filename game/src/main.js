// Prism Coast Kart GP — race state machine and main loop.
// Menu → countdown grid → 3-lap race against 7 AI rivals → results.
// Items, drift boost, a crystal-gate shortcut and comeback-weighted item
// rolls keep every lap contested.
import { buildTrack, surfaceAt, pointAtIndex, WORLD } from './track.js';
import { createKart, stepKart, applyBoost, applySpinHit, resolveKartCollision } from './physics.js';
import { rollItem, stepSeekerOrb, ITEM_INFO } from './items.js';
import { rankKarts, lapFromProgress, unwrapProgress, ordinal } from './race.js';
import { makeAiDriver, aiInput, aiWantsItem } from './ai.js';
import { prerenderTrack, drawKart, drawItemBox, drawPeel, drawSeekerOrb, drawBoostPad } from './render.js';
import { drawHud, drawMenu, drawResults } from './hud.js';
import { KartAudio } from './audio.js';

const TOTAL_LAPS = 3;
const ROSTER = [
  { name: 'Vega', colour: '#8b5cf6', colourLight: '#c4b5fd', colourDark: '#5b21b6', skill: 0.96 },
  { name: 'Milo', colour: '#f97316', colourLight: '#fdba74', colourDark: '#c2410c', skill: 0.90 },
  { name: 'Juno', colour: '#22c55e', colourLight: '#86efac', colourDark: '#15803d', skill: 0.93 },
  { name: 'You', colour: '#06b6d4', colourLight: '#67e8f9', colourDark: '#0e7490', skill: 1 },
  { name: 'Rocco', colour: '#ef4444', colourLight: '#fca5a5', colourDark: '#b91c1c', skill: 0.88 },
  { name: 'Pia', colour: '#eab308', colourLight: '#fde047', colourDark: '#a16207', skill: 0.91 },
  { name: 'Nils', colour: '#3b82f6', colourLight: '#93c5fd', colourDark: '#1d4ed8', skill: 0.86 },
  { name: 'Sable', colour: '#ec4899', colourLight: '#f9a8d4', colourDark: '#be185d', skill: 0.94 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { width: 1280, height: 720 };
function resize() {
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  canvas.width = view.width;
  canvas.height = view.height;
}
window.addEventListener('resize', resize);
resize();

const track = buildTrack();
const trackImage = prerenderTrack(track);
const audio = new KartAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  mode: 'menu', // menu | countdown | race | paused | results
  time: 0, raceTime: 0, countdown: 0, lastCount: 4,
  karts: [], player: null, standings: [], playerPosition: 4, playerLap: 1,
  totalLaps: TOTAL_LAPS, track,
  itemBoxes: [], orbs: [], peels: [], particles: [],
  banner: '', bannerUntil: 0, message: '', messageUntil: 0,
  camera: { x: 1600, y: 2250, zoom: 1 },
  bestLap: null, lapStartedAt: 0, finishTimer: 0, startButton: null,
  frozenShot: Boolean(shotMode),
};

function gridSlot(slot) {
  return pointAtIndex(track, track.startIndex - 14 - Math.floor(slot / 2) * 13, slot % 2 ? 42 : -42);
}

function resetRace() {
  state.karts = ROSTER.map((entry, slot) => {
    const p = gridSlot(slot);
    const kart = Object.assign(createKart(p), entry, {
      isPlayer: entry.name === 'You',
      lastIndex: track.startIndex - 14 - Math.floor(slot / 2) * 13,
      totalProgress: -14 - Math.floor(slot / 2) * 13,
      finishTime: null,
      driver: makeAiDriver(entry.skill, [-38, 30, -18, 0, 38, -30, 16, -8][slot]),
    });
    return kart;
  });
  state.player = state.karts.find(k => k.isPlayer);
  state.itemBoxes = [];
  for (const row of track.itemRows) {
    for (const lateral of [-48, 0, 48]) {
      const p = pointAtIndex(track, row, lateral);
      state.itemBoxes.push({ x: p.x, y: p.y, respawn: 0, phase: Math.random() * 6 });
    }
  }
  state.orbs = [];
  state.peels = [];
  state.particles = [];
  state.raceTime = 0;
  state.bestLap = null;
  state.lapStartedAt = 0;
  state.banner = '';
  state.message = '';
  updateStandings();
  snapCamera();
}

function updateStandings() {
  state.standings = rankKarts(state.karts);
  state.playerPosition = state.standings.indexOf(state.player) + 1;
  state.playerLap = lapFromProgress(state.player.totalProgress, track.samples.length, TOTAL_LAPS);
}

function snapCamera() {
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
}

function showBanner(text, seconds = 1.6) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}
function showMessage(text, seconds = 2.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function burst(x, y, colours, count, speed = 190, life = 0.7, size = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      colour: colours[Math.floor(Math.random() * colours.length)],
      size: size * (0.6 + Math.random() * 0.9), gravity: 260,
    });
  }
}

function useItem(kart) {
  if (!kart.item || kart.spinTime > 0) return;
  const type = kart.item;
  kart.item = null;
  if (type === 'boost') {
    applyBoost(kart, 1.7, 1.3);
    if (kart.isPlayer) { audio.boost(); showMessage('Sunfruit Boost!'); }
    burst(kart.x, kart.y, ['#ffb02e', '#ffe94d', '#ffffff'], 16, 150, 0.5);
  } else if (type === 'shield') {
    kart.shieldTime = 7;
    if (kart.isPlayer) { audio.shieldUp(); showMessage('Tide Shield up!'); }
  } else if (type === 'peel') {
    const bx = kart.x - Math.cos(kart.angle) * 52;
    const by = kart.y - Math.sin(kart.angle) * 52;
    state.peels.push({ x: bx, y: by, owner: kart, age: 0, phase: Math.random() * 6 });
    if (kart.isPlayer) showMessage('Prism Peel dropped!');
  } else if (type === 'seeker') {
    const ahead = state.standings[state.standings.indexOf(kart) - 1] || null;
    state.orbs.push({
      x: kart.x + Math.cos(kart.angle) * 46, y: kart.y + Math.sin(kart.angle) * 46,
      angle: kart.angle, speed: 640, life: 7, owner: kart, target: ahead,
    });
    if (kart.isPlayer) { audio.launch(); showMessage(ahead ? `Seeker Orb → ${ahead.name}!` : 'Seeker Orb away!'); }
  }
}

function hitKart(kart, source) {
  const spun = applySpinHit(kart);
  if (spun) {
    burst(kart.x, kart.y, ['#ffe94d', '#ffffff', '#ff8fab'], 22, 220, 0.8, 6);
    if (kart.isPlayer) { audio.hit(); showMessage(source === 'peel' ? 'You slipped on a peel!' : 'Hit! You spun out!'); }
    else if (source === 'orb') showMessage(`${kart.name} spun out!`, 1.6);
  } else if (kart.isPlayer) {
    audio.shieldUp();
    showMessage('Shield blocked it!');
    burst(kart.x, kart.y, ['#3fd2ff', '#ffffff'], 18, 180, 0.6);
  }
  return spun;
}

const keys = new Set();
window.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  audio.unlock();
  if (key === 'm') audio.setMuted(!audio.muted);
  if (state.mode === 'menu' && (key === 'enter' || key === ' ')) startCountdown();
  else if (state.mode === 'results' && key === 'enter') startCountdown();
  else if (state.mode === 'race' && key === ' ') useItem(state.player);
  if ((key === 'p' || key === 'escape') && (state.mode === 'race' || state.mode === 'paused')) {
    state.mode = state.mode === 'race' ? 'paused' : 'race';
  }
  if (key === 'r' && state.mode !== 'menu') startCountdown();
  if (key === 'backspace' && state.mode === 'race') resetPlayerToTrack();
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('pointerdown', event => {
  audio.unlock();
  if (state.mode === 'menu' && state.startButton) {
    const b = state.startButton;
    if (event.clientX >= b.x && event.clientX <= b.x + b.w && event.clientY >= b.y && event.clientY <= b.y + b.h) startCountdown();
  } else if (state.mode === 'results') startCountdown();
  else if (state.mode === 'race') useItem(state.player);
});

function resetPlayerToTrack() {
  const p = pointAtIndex(track, state.player.lastIndex, 0);
  state.player.x = p.x; state.player.y = p.y;
  state.player.angle = p.angle;
  state.player.vx = 0; state.player.vy = 0;
  showMessage('Back on track!');
}

function playerInput() {
  const throttle = (keys.has('w') || keys.has('arrowup') ? 1 : 0) + (keys.has('s') || keys.has('arrowdown') ? -1 : 0);
  const steer = (keys.has('d') || keys.has('arrowright') ? 1 : 0) + (keys.has('a') || keys.has('arrowleft') ? -1 : 0);
  return { throttle, steer, drift: keys.has('shift') };
}

function startCountdown() {
  resetRace();
  state.mode = 'countdown';
  state.countdown = 3.6;
  state.lastCount = 4;
  audio.unlock();
}

function stepRace(dt) {
  state.raceTime += dt;
  const playerProgress = state.player.totalProgress;
  for (const kart of state.karts) {
    const surface = surfaceAt(track, kart.x, kart.y, kart.lastIndex);
    const surfaceProps = surface.kind === 'road' ? { grip: 1, maxSpeed: 452 }
      : surface.kind === 'shortcut' ? { grip: 0.92, maxSpeed: 438 }
      : surface.kind === 'shoulder' ? { grip: 0.8, maxSpeed: 330 }
      : { grip: 0.55, maxSpeed: 196 };
    let input;
    if (kart.isPlayer && !params.has('demo')) input = playerInput();
    else {
      input = aiInput(track, kart, kart.driver, state.peels, playerProgress, state.time);
      if (aiWantsItem(kart.driver, kart, dt)) useItem(kart);
    }
    if (kart.finishTime) input = { throttle: 0.55, steer: input.steer, drift: false };
    const wasBoosting = kart.boostTime > 0;
    stepKart(kart, input, dt, surfaceProps);
    kart.x = Math.max(46, Math.min(WORLD.width - 46, kart.x));
    kart.y = Math.max(46, Math.min(WORLD.height - 46, kart.y));
    if (kart.isPlayer && !wasBoosting && kart.boostTime > 0 && kart.speed > 200) audio.boost();
    const after = surfaceAt(track, kart.x, kart.y, kart.lastIndex);
    const previousLap = lapFromProgress(kart.totalProgress, track.samples.length, TOTAL_LAPS + 1);
    unwrapProgress(kart, after.index, track.samples.length);
    const newLap = lapFromProgress(kart.totalProgress, track.samples.length, TOTAL_LAPS + 1);
    if (kart.isPlayer && newLap > previousLap && kart.totalProgress > 0) {
      const lapTime = state.raceTime - state.lapStartedAt;
      if (state.lapStartedAt > 0 && (!state.bestLap || lapTime < state.bestLap)) state.bestLap = lapTime;
      state.lapStartedAt = state.raceTime;
      if (newLap === TOTAL_LAPS) { showBanner('FINAL LAP!'); audio.count(true); }
      else if (newLap < TOTAL_LAPS) showBanner(`LAP ${newLap}`);
    }
    if (!kart.finishTime && kart.totalProgress >= TOTAL_LAPS * track.samples.length) {
      kart.finishTime = state.raceTime;
      if (kart.isPlayer) {
        updateStandings();
        showBanner(state.playerPosition === 1 ? '🏁 1st — YOU WIN!' : `🏁 ${ordinal(state.playerPosition)} place!`, 3);
        audio.fanfare();
        burst(kart.x, kart.y, ['#ffe94d', '#ff6ec7', '#3fd2ff', '#7df9ff', '#ffffff'], 90, 340, 1.6, 7);
        state.finishTimer = 2.4;
      }
    }
    // Boost pads.
    for (const padIndex of track.boostPads) {
      const p = pointAtIndex(track, padIndex, 0);
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 72 && kart.boostTime <= 0.1) {
        applyBoost(kart, 1.05, 1.15);
        if (kart.isPlayer) audio.boost();
      }
    }
    // Item boxes.
    if (!kart.item && kart.itemCooldown <= 0) {
      for (const box of state.itemBoxes) {
        if (box.respawn <= 0 && Math.hypot(kart.x - box.x, kart.y - box.y) < 44) {
          box.respawn = 6;
          const position = state.standings.indexOf(kart) + 1;
          kart.item = rollItem(position, state.karts.length, Math.random());
          kart.itemCooldown = 0.6;
          burst(box.x, box.y, ['#7df9ff', '#c77dff', '#ff6ec7'], 14, 160, 0.55);
          if (kart.isPlayer) { audio.pickup(); showMessage(`${ITEM_INFO[kart.item].name}! Press SPACE`); }
          break;
        }
      }
    }
    if (kart.drifting && Math.abs(kart.speed) > 180 && Math.random() < 0.75) {
      state.particles.push({
        x: kart.x - Math.cos(kart.angle) * 24, y: kart.y - Math.sin(kart.angle) * 24,
        vx: -kart.vx * 0.12 + (Math.random() - 0.5) * 50, vy: -kart.vy * 0.12 + (Math.random() - 0.5) * 50,
        life: 0.55, maxLife: 0.55,
        colour: kart.driftCharge >= 2 ? '#ff6ec7' : kart.driftCharge >= 1 ? '#ffb02e' : 'rgba(235,240,255,0.85)',
        size: kart.driftCharge >= 1 ? 6 : 9, gravity: -30,
      });
    }
    if (kart.boostTime > 0 && Math.random() < 0.8) {
      state.particles.push({
        x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34,
        vx: -Math.cos(kart.angle) * 130, vy: -Math.sin(kart.angle) * 130,
        life: 0.34, maxLife: 0.34, colour: Math.random() < 0.5 ? '#ffb02e' : '#ff6ec7',
        size: 7, gravity: 0,
      });
    }
  }
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) resolveKartCollision(state.karts[i], state.karts[j]);
  }
  for (const box of state.itemBoxes) if (box.respawn > 0) box.respawn -= dt;
  state.orbs = state.orbs.filter(orb => {
    stepSeekerOrb(orb, orb.target && !orb.target.finishTime ? orb.target : null, dt);
    if (Math.random() < 0.85) {
      state.particles.push({ x: orb.x, y: orb.y, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, colour: '#ff8fab', size: 6, gravity: 0 });
    }
    for (const kart of state.karts) {
      if (kart !== orb.owner && Math.hypot(kart.x - orb.x, kart.y - orb.y) < 42) {
        hitKart(kart, 'orb');
        return false;
      }
    }
    return orb.life > 0;
  });
  state.peels = state.peels.filter(peel => {
    peel.age += dt;
    for (const kart of state.karts) {
      if (peel.age > 0.7 && Math.hypot(kart.x - peel.x, kart.y - peel.y) < 40) {
        hitKart(kart, 'peel');
        return false;
      }
    }
    return peel.age < 45;
  });
  updateStandings();
  if (state.finishTimer > 0) {
    state.finishTimer -= dt;
    if (state.finishTimer <= 0) state.mode = 'results';
  }
  // Wrong-way nudge.
  const headingIndex = ((Math.floor(state.player.lastIndex) % track.samples.length) + track.samples.length) % track.samples.length;
  const heading = track.samples[headingIndex].angle;
  let diff = state.player.angle - heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) > 2.3 && Math.abs(state.player.speed) > 90 && !state.player.finishTime) {
    showMessage('⚠ WRONG WAY!', 0.4);
  }
}

function update(dt) {
  state.time += dt;
  if (state.banner && state.time > state.bannerUntil) state.banner = '';
  if (state.message && state.time > state.messageUntil) state.message = '';
  state.particles = state.particles.filter(p => {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    return p.life > 0;
  });
  if (state.frozenShot) return;
  if (state.mode === 'countdown') {
    state.countdown -= dt;
    const count = Math.ceil(state.countdown - 0.6);
    if (count !== state.lastCount && count >= 0) {
      state.lastCount = count;
      showBanner(count === 0 ? 'GO!' : String(count), count === 0 ? 1.1 : 0.95);
      audio.count(count === 0);
    }
    if (state.countdown <= 0.6) state.mode = 'race';
  } else if (state.mode === 'race') {
    stepRace(dt);
  } else if (state.mode === 'menu') {
    const t = state.time * 0.045;
    const p = pointAtIndex(track, (t % 1) * track.samples.length, 0);
    state.camera.x += (p.x - state.camera.x) * 0.02;
    state.camera.y += (p.y - state.camera.y) * 0.02;
  }
  if (state.mode === 'race' || state.mode === 'countdown' || state.mode === 'results') {
    const lead = 0.16;
    const tx = state.player.x + state.player.vx * lead;
    const ty = state.player.y + state.player.vy * lead;
    state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 5.5);
    state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 5.5);
  }
  audio.engine(Math.min(1, Math.abs(state.player.speed) / 620), state.mode === 'race');
  audio.music(state.mode === 'race');
}

function draw() {
  const zoom = Math.max(0.72, Math.min(1.05, view.width / 1280));
  ctx.fillStyle = '#1d7a52';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.save();
  ctx.translate(view.width / 2, view.height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-state.camera.x, -state.camera.y);
  ctx.drawImage(trackImage, 0, 0);
  for (const pad of track.boostPads) drawBoostPad(ctx, track, pad, state.time);
  for (const box of state.itemBoxes) drawItemBox(ctx, box, state.time);
  for (const peel of state.peels) drawPeel(ctx, peel, state.time);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state.time);
  for (const orb of state.orbs) drawSeekerOrb(ctx, orb, state.time);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  const vignette = ctx.createRadialGradient(view.width / 2, view.height / 2, view.height * 0.55, view.width / 2, view.height / 2, view.height * 1.05);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(8,10,36,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.width, view.height);

  if (state.mode === 'menu') drawMenu(ctx, view, state);
  else {
    drawHud(ctx, view, state);
    if (state.mode === 'paused') {
      ctx.fillStyle = 'rgba(10,14,40,0.62)';
      ctx.fillRect(0, 0, view.width, view.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 72px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', view.width / 2, view.height / 2);
      ctx.font = '700 27px system-ui, sans-serif';
      ctx.fillText('P resume · R restart · M mute', view.width / 2, view.height / 2 + 52);
    }
    if (state.mode === 'results') drawResults(ctx, view, state);
  }
}

// Deterministic scenes for screenshots (also handy as a demo): real game
// state arranged at the moments that show the race best.
function arrangeShotScene(name) {
  resetRace();
  const n = track.samples.length;
  const place = (kart, index, lateral, progress) => {
    const p = pointAtIndex(track, index, lateral);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.lastIndex = ((index % n) + n) % n;
    kart.totalProgress = progress;
    kart.speed = 430;
    kart.vx = Math.cos(p.angle) * 430;
    kart.vy = Math.sin(p.angle) * 430;
  };
  if (name === 'grid') {
    state.mode = 'countdown';
    state.banner = '3';
    state.bannerUntil = Infinity;
    state.raceTime = 0;
  } else if (name === 'items') {
    state.mode = 'race';
    state.raceTime = 12.42;
    const row = track.itemRows[1];
    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    order.forEach((slot, i) => {
      place(state.karts[slot], row - 16 - i * 7, [-40, 38, -8, 30, -44, 12, -26, 44][i], row - 16 - i * 7);
    });
    state.player.item = 'boost';
    state.karts[2].shieldTime = 5;
    state.karts[0].boostTime = 1;
    const peelP = pointAtIndex(track, row - 34, -20);
    state.peels.push({ x: peelP.x, y: peelP.y, owner: state.karts[1], age: 3, phase: 1 });
    const orbP = pointAtIndex(track, row - 6, 18);
    state.orbs.push({ x: orbP.x, y: orbP.y, angle: orbP.angle, speed: 640, life: 5, owner: state.player, target: state.karts[2] });
    showMessage('Sunfruit Boost! Press SPACE', Infinity);
  } else if (name === 'finish') {
    state.mode = 'race';
    state.raceTime = 74.87;
    state.bestLap = 24.31;
    place(state.player, track.startIndex + 4, -18, TOTAL_LAPS * n + 4);
    state.player.finishTime = state.raceTime;
    state.player.boostTime = 1.2;
    [0, 2, 1, 7, 4, 5, 6].forEach((slot, i) => {
      place(state.karts[slot], track.startIndex - 9 - i * 7, [34, -40, 8, 44, -14, 26, -34][i], TOTAL_LAPS * n - 9 - i * 7);
    });
    showBanner('🏁 1st — YOU WIN!', Infinity);
    burst(state.player.x, state.player.y - 40, ['#ffe94d', '#ff6ec7', '#3fd2ff', '#7df9ff', '#ffffff'], 80, 320, 2.2, 7);
  } else { // cover: lap-2 pack fight on the start straight, everything visible
    state.mode = 'race';
    state.raceTime = 34.24;
    state.bestLap = 25.08;
    const base = track.itemRows[0] - 16;
    const slotsInOrder = [0, 3, 2, 7, 1, 5, 4, 6];
    slotsInOrder.forEach((slot, i) => {
      place(state.karts[slot], base - i * 8, [30, -26, 42, -46, 6, -12, 48, -34][i], n + base - i * 8);
    });
    state.player.item = 'seeker';
    state.player.boostTime = 1.4;
    state.player.driftCharge = 2;
    state.karts[2].shieldTime = 6;
    state.karts[7].drifting = true;
    state.karts[7].driftCharge = 1;
    const orbP = pointAtIndex(track, base + 11, -22);
    state.orbs.push({ x: orbP.x, y: orbP.y, angle: orbP.angle, speed: 640, life: 5, owner: state.player, target: state.karts[0] });
    const peelP = pointAtIndex(track, base - 26, 24);
    state.peels.push({ x: peelP.x, y: peelP.y, owner: state.karts[2], age: 4, phase: 2 });
    showBanner('LAP 2', Infinity);
    showMessage('Seeker Orb → Vega!', Infinity);
  }
  updateStandings();
  snapCamera();
  // Nudge the camera ahead so the action ahead of the player is in frame.
  state.camera.x += Math.cos(state.player.angle) * 90;
  state.camera.y += Math.sin(state.player.angle) * 90;
}

resetRace();
if (shotMode) arrangeShotScene(shotMode);
else if (params.has('demo')) startCountdown();

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

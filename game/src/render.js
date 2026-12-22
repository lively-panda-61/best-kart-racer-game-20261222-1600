// World rendering: the whole Prism Coast circuit is pre-rendered once to an
// offscreen canvas (sea, meadow, asphalt, crystal shortcut, grandstand,
// palms and prism shards), then karts, items and particles draw per frame.
import { WORLD, ROAD_HALF_WIDTH, pointAtIndex } from './track.js';

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function traceCentreline(ctx, samples) {
  ctx.beginPath();
  samples.forEach((s, i) => i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
  ctx.closePath();
}

function drawTree(ctx, x, y, r, hue) {
  ctx.fillStyle = 'rgba(20,60,40,0.35)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.4, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4632';
  ctx.beginPath(); ctx.arc(x, y, r * 0.18, 0, Math.PI * 2); ctx.fill();
  const greens = [`hsl(${hue} 55% 30%)`, `hsl(${hue} 60% 38%)`, `hsl(${hue + 18} 65% 46%)`];
  greens.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + (i - 1) * r * 0.34, y - i * r * 0.16, r * (0.82 - i * 0.16), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.42, r * 0.34, 0, Math.PI * 2); ctx.fill();
}

function drawCrystal(ctx, x, y, size, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(30,20,70,0.30)';
  ctx.beginPath(); ctx.ellipse(size * 0.3, size * 0.35, size * 0.8, size * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(-size, -size, size, size);
  grad.addColorStop(0, '#7df9ff'); grad.addColorStop(0.55, '#8b7bff'); grad.addColorStop(1, '#ff6ec7');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size * 0.55, size * 0.25); ctx.lineTo(size * 0.18, size);
  ctx.lineTo(-size * 0.35, size * 0.8); ctx.lineTo(-size * 0.6, -size * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size * 0.2, size * 0.1); ctx.lineTo(-size * 0.25, size * 0.35);
  ctx.lineTo(-size * 0.6, -size * 0.1); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawGrandstand(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(20,25,60,0.35)';
  ctx.fillRect(-215, -58, 450, 150);
  ctx.fillStyle = '#2c3a6e';
  ctx.fillRect(-225, -70, 450, 140);
  const crowd = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#f8f7ff', '#ff9f1c'];
  const rand = seededRandom(77);
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = crowd[Math.floor(rand() * crowd.length)];
      ctx.beginPath();
      ctx.arc(-205 + i * 9.2 + rand() * 3, -48 + row * 22 + rand() * 4, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const roof = ctx.createLinearGradient(0, -95, 0, -55);
  roof.addColorStop(0, '#ff6ec7'); roof.addColorStop(1, '#7b2ff7');
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(-245, -58); ctx.lineTo(245, -58); ctx.lineTo(215, -98); ctx.lineTo(-215, -98);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRISM COAST GP', 0, -66);
  ctx.restore();
}

export function prerenderTrack(track) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(20261222);

  const meadow = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  meadow.addColorStop(0, '#2e9e6b'); meadow.addColorStop(0.5, '#35b377'); meadow.addColorStop(1, '#27875e');
  ctx.fillStyle = meadow;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `hsla(${130 + rand() * 40} 60% ${30 + rand() * 22}% / 0.16)`;
    ctx.beginPath();
    ctx.ellipse(rand() * WORLD.width, rand() * WORLD.height, 60 + rand() * 190, 34 + rand() * 90, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Coast water in the corners and a lagoon inside the eastern loop.
  const water = (x, y, rx, ry) => {
    const g = ctx.createRadialGradient(x, y, 20, x, y, rx);
    g.addColorStop(0, '#57d7e8'); g.addColorStop(0.75, '#1d9bbf'); g.addColorStop(1, '#14779c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.96, ry * 0.94, 0.3, 0.4, 2.4); ctx.stroke();
  };
  water(3930, 2625, 700, 450);
  water(270, 180, 580, 350);
  water(2640, 1470, 420, 300);
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.ellipse(2640, 1470, 462, 336, 0.3, 0, Math.PI * 2); ctx.fill();
  water(2640, 1470, 410, 290);

  // Crystal shortcut first, under the main road at both mouths.
  const sc = track.shortcut;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = sc.halfWidth * 2 + 22;
  ctx.beginPath(); ctx.moveTo(sc.ax, sc.ay); ctx.lineTo(sc.bx, sc.by); ctx.stroke();
  ctx.strokeStyle = '#e8cf96';
  ctx.lineWidth = sc.halfWidth * 2;
  ctx.beginPath(); ctx.moveTo(sc.ax, sc.ay); ctx.lineTo(sc.bx, sc.by); ctx.stroke();
  for (let i = 0; i < 90; i++) {
    const t = rand();
    const x = sc.ax + (sc.bx - sc.ax) * t + (rand() - 0.5) * 80;
    const y = sc.ay + (sc.by - sc.ay) * t + (rand() - 0.5) * 80;
    ctx.fillStyle = `hsla(${180 + rand() * 140} 90% 72% / 0.5)`;
    ctx.fillRect(x, y, 5, 5);
  }

  // Road: violet apron, white edge, asphalt, prism edge ticks, centre dashes.
  traceCentreline(ctx, track.samples);
  ctx.strokeStyle = '#5b3a9e'; ctx.lineWidth = ROAD_HALF_WIDTH * 2 + 34; ctx.stroke();
  traceCentreline(ctx, track.samples);
  ctx.strokeStyle = '#f4f6ff'; ctx.lineWidth = ROAD_HALF_WIDTH * 2 + 14; ctx.stroke();
  traceCentreline(ctx, track.samples);
  const asphalt = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  asphalt.addColorStop(0, '#3d4457'); asphalt.addColorStop(0.5, '#454e63'); asphalt.addColorStop(1, '#383f52');
  ctx.strokeStyle = asphalt; ctx.lineWidth = ROAD_HALF_WIDTH * 2; ctx.stroke();
  for (let i = 0; i < track.samples.length; i += 6) {
    const s = track.samples[i];
    const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
    ctx.fillStyle = (i / 6) % 2 ? '#22d3ee' : '#f472b6';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(s.x + nx * side * (ROAD_HALF_WIDTH + 3), s.y + ny * side * (ROAD_HALF_WIDTH + 3));
      ctx.rotate(s.angle);
      ctx.fillRect(-13, -5, 26, 10);
      ctx.restore();
    }
  }
  ctx.setLineDash([34, 30]);
  traceCentreline(ctx, track.samples);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 1400; i++) {
    const s = track.samples[Math.floor(rand() * track.samples.length)];
    const off = (rand() - 0.5) * ROAD_HALF_WIDTH * 1.8;
    ctx.fillStyle = `rgba(255,255,255,${0.03 + rand() * 0.06})`;
    ctx.fillRect(s.x - Math.sin(s.angle) * off, s.y + Math.cos(s.angle) * off, 4, 4);
  }

  // Start/finish checker and grid slots.
  const start = pointAtIndex(track, track.startIndex, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 12; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#14161f' : '#ffffff';
      ctx.fillRect(-14 + row * 14, -ROAD_HALF_WIDTH + col * (ROAD_HALF_WIDTH * 2 / 12), 14, ROAD_HALF_WIDTH * 2 / 12);
    }
  }
  ctx.restore();
  for (let slot = 0; slot < 8; slot++) {
    const p = pointAtIndex(track, track.startIndex - 14 - Math.floor(slot / 2) * 13, slot % 2 ? 42 : -42);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-30, -24, 60, 48);
    ctx.restore();
  }

  // Scenery kept clear of the road and the shortcut.
  const clearOfRoad = (x, y, margin) => {
    for (let i = 0; i < track.samples.length; i += 3) {
      const s = track.samples[i];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < margin * margin) return false;
    }
    const dx = sc.bx - sc.ax, dy = sc.by - sc.ay;
    const t = Math.max(0, Math.min(1, ((x - sc.ax) * dx + (y - sc.ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (sc.ax + dx * t), y - (sc.ay + dy * t)) > margin * 0.8;
  };
  drawGrandstand(ctx, 1600, 2700, 0);
  let placed = 0, guard = 0;
  while (placed < 260 && guard++ < 3000) {
    const x = 60 + rand() * (WORLD.width - 120);
    const y = 60 + rand() * (WORLD.height - 120);
    if (!clearOfRoad(x, y, 215)) continue;
    const kind = rand();
    if (kind < 0.62) drawTree(ctx, x, y, 26 + rand() * 34, 128 + rand() * 36);
    else if (kind < 0.85) drawCrystal(ctx, x, y, 24 + rand() * 40, rand() * Math.PI);
    else {
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath(); ctx.ellipse(x, y, 26 + rand() * 30, 18 + rand() * 20, rand() * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.ellipse(x - 8, y - 8, 14, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    placed++;
  }
  for (let i = 0; i < 500; i++) {
    const x = rand() * WORLD.width, y = rand() * WORLD.height;
    if (!clearOfRoad(x, y, ROAD_HALF_WIDTH + 24)) continue;
    ctx.fillStyle = ['#ffd166', '#ff8fab', '#ffffff', '#c77dff'][Math.floor(rand() * 4)];
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Crystal gate marking the shortcut entrance.
  for (const t of [0.04, 0.5, 0.96]) {
    const x = sc.ax + (sc.bx - sc.ax) * t, y = sc.ay + (sc.by - sc.ay) * t;
    drawCrystal(ctx, x - 58, y - 30, 34, 0.4);
    drawCrystal(ctx, x + 58, y + 30, 30, -0.5);
  }
  return canvas;
}

export function drawBoostPad(ctx, track, index, time) {
  const p = pointAtIndex(track, index, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const pulse = 0.75 + Math.sin(time * 6) * 0.25;
  ctx.fillStyle = `rgba(255,140,0,${0.30 * pulse})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 58, 74, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 1 ? '#ffe94d' : '#ff8c1a';
    ctx.beginPath();
    const x = -34 + i * 30;
    ctx.moveTo(x, -52); ctx.lineTo(x + 30, 0); ctx.lineTo(x, 52); ctx.lineTo(x + 14, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawItemBox(ctx, box, time) {
  if (box.respawn > 0) return;
  const bob = Math.sin(time * 3.4 + box.phase) * 5;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(20,20,60,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(time * 2.2 + box.phase) * 0.28);
  const grad = ctx.createLinearGradient(-24, -24, 24, 24);
  grad.addColorStop(0, '#7df9ff'); grad.addColorStop(0.5, '#c77dff'); grad.addColorStop(1, '#ff6ec7');
  ctx.shadowColor = '#c77dff';
  ctx.shadowBlur = 22;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -27); ctx.lineTo(24, 0); ctx.lineTo(0, 27); ctx.lineTo(-24, 0);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  ctx.restore();
}

export function drawPeel(ctx, peel, time) {
  ctx.save();
  ctx.translate(peel.x, peel.y);
  ctx.rotate(Math.sin(time * 2 + peel.phase) * 0.2);
  ctx.fillStyle = 'rgba(20,20,40,0.30)';
  ctx.beginPath(); ctx.ellipse(2, 10, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe94d';
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, -20, 26, -24); ctx.quadraticCurveTo(14, -6, 4, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f5c518';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5b00';
  ctx.fillRect(-2, -16, 5, 9);
  ctx.restore();
}

export function drawSeekerOrb(ctx, orb, time) {
  ctx.save();
  ctx.translate(orb.x, orb.y);
  ctx.shadowColor = '#ff4d7e';
  ctx.shadowBlur = 26;
  const grad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 19);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.45, '#ff8fab'); grad.addColorStop(1, '#e01e5a');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, 17 + Math.sin(time * 14) * 2, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 24, time * 7, time * 7 + 4.2); ctx.stroke();
  ctx.restore();
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(15,18,40,0.38)';
  ctx.beginPath(); ctx.ellipse(5, 10, 36, 22, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  if (kart.boostTime > 0) {
    const flame = 34 + Math.sin(time * 42 + kart.x) * 12;
    const grad = ctx.createLinearGradient(-26, 0, -26 - flame, 0);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, '#ffb02e'); grad.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-24, -11); ctx.lineTo(-26 - flame, 0); ctx.lineTo(-24, 11);
    ctx.closePath(); ctx.fill();
  }
  // Wheels with pale hubs, rear pair larger.
  ctx.fillStyle = '#191c26';
  for (const [wx, wy, wr] of [[19, -21, 10], [19, 21, 10], [-19, -23, 12], [-19, 23, 12]]) {
    ctx.beginPath(); ctx.ellipse(wx, wy, wr, wr * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d7deeb';
    ctx.beginPath(); ctx.arc(wx, wy, wr * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#191c26';
  }
  // Body: nose, side pods, cockpit, spoiler — shaded with a top highlight.
  const body = ctx.createLinearGradient(0, -24, 0, 24);
  body.addColorStop(0, kart.colourLight); body.addColorStop(0.5, kart.colour); body.addColorStop(1, kart.colourDark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.quadraticCurveTo(36, -15, 18, -17); ctx.lineTo(-8, -21);
  ctx.quadraticCurveTo(-28, -20, -28, -8); ctx.lineTo(-28, 8);
  ctx.quadraticCurveTo(-28, 20, -8, 21); ctx.lineTo(18, 17);
  ctx.quadraticCurveTo(36, 15, 38, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,30,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(36, -4); ctx.lineTo(12, -5); ctx.lineTo(12, 5); ctx.lineTo(36, 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.colourDark;
  ctx.fillRect(-36, -25, 10, 50);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-36, -25, 10, 7); ctx.fillRect(-36, 18, 10, 7);
  ctx.fillStyle = '#232838';
  ctx.beginPath(); ctx.ellipse(-6, 0, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Driver: suit shoulders, helmet with visor and stripe.
  ctx.fillStyle = kart.colour;
  ctx.beginPath(); ctx.ellipse(-8, 0, 11, 12, 0, 0, Math.PI * 2); ctx.fill();
  const helmet = ctx.createRadialGradient(-4, -5, 2, -2, 0, 13);
  helmet.addColorStop(0, '#ffffff'); helmet.addColorStop(0.55, kart.colourLight); helmet.addColorStop(1, kart.colour);
  ctx.fillStyle = helmet;
  ctx.beginPath(); ctx.arc(-2, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.colour;
  ctx.fillRect(-13, -3, 22, 6);
  ctx.fillStyle = '#16202e';
  ctx.beginPath(); ctx.ellipse(5, 0, 6.5, 8.5, 0, -1.2, 1.2); ctx.fill();
  ctx.fillStyle = 'rgba(140,220,255,0.8)';
  ctx.beginPath(); ctx.ellipse(7, -3, 3, 4, 0.4, 0, Math.PI * 2); ctx.fill();
  if (kart.shieldTime > 0) {
    ctx.strokeStyle = 'rgba(63,210,255,0.9)';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#3fd2ff'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(0, 0, 46 + Math.sin(time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(63,210,255,0.13)';
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (kart.isPlayer) {
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ffe94d';
    ctx.strokeStyle = '#7a5b00'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 52 + bob);
    ctx.lineTo(kart.x - 13, kart.y - 72 + bob);
    ctx.lineTo(kart.x + 13, kart.y - 72 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,34,0.55)';
    const w = ctx.measureText(kart.name).width + 14;
    ctx.beginPath(); ctx.roundRect(kart.x - w / 2, kart.y - 58, w, 21, 10); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(kart.name, kart.x, kart.y - 43);
  }
}

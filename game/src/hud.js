// Heads-up display: oversized lap and position, item slot, speed, live
// standings and a minimap — all readable at contact-sheet size.
import { ITEM_INFO } from './items.js';
import { ordinal, formatRaceTime } from './race.js';
import { WORLD } from './track.js';

function panel(ctx, x, y, w, h, radius = 18) {
  ctx.fillStyle = 'rgba(13,17,42,0.78)';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill(); ctx.stroke();
}

export function drawItemIcon(ctx, type, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (type === 'boost') {
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.moveTo(size * 0.15, -size); ctx.lineTo(size * 0.75, -size * 0.1);
    ctx.lineTo(size * 0.2, -size * 0.05); ctx.lineTo(size * 0.55, size);
    ctx.lineTo(-size * 0.7, size * 0.05); ctx.lineTo(-size * 0.12, 0);
    ctx.closePath(); ctx.fill();
  } else if (type === 'seeker') {
    const grad = ctx.createRadialGradient(-size * 0.3, -size * 0.3, 2, 0, 0, size);
    grad.addColorStop(0, '#fff'); grad.addColorStop(0.5, '#ff8fab'); grad.addColorStop(1, '#e01e5a');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, size, 0.4, 4.6); ctx.stroke();
  } else if (type === 'peel') {
    ctx.fillStyle = '#ffe94d';
    for (const a of [-0.9, -0.3, 0.35, 0.95]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.4, -size * 0.8, size, -size * 0.95);
      ctx.quadraticCurveTo(size * 0.55, -size * 0.25, size * 0.15, size * 0.25);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#f5c518';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'shield') {
    ctx.strokeStyle = '#3fd2ff'; ctx.lineWidth = 6;
    ctx.fillStyle = 'rgba(63,210,255,0.22)';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#bff1ff';
    ctx.beginPath(); ctx.arc(-size * 0.3, -size * 0.35, size * 0.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHud(ctx, view, state) {
  const { width: w, height: h } = view;
  const player = state.player;
  ctx.textBaseline = 'alphabetic';

  // Position + lap, top-left, as large as the frame allows.
  panel(ctx, 18, 16, 252, 128);
  ctx.fillStyle = '#ffe94d';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(ordinal(state.playerPosition), 36, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText('/ 8', 168, 92);
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`LAP ${state.playerLap}/${state.totalLaps}`, 36, 132);

  // Race clock, top-centre.
  panel(ctx, w / 2 - 105, 16, 210, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(formatRaceTime(state.raceTime), w / 2, 58);

  // Live standings, top-right.
  panel(ctx, w - 218, 16, 200, 8 * 27 + 44);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STANDINGS', w - 198, 44);
  state.standings.forEach((kart, i) => {
    const y = 72 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,233,77,0.28)';
      ctx.beginPath(); ctx.roundRect(w - 208, y - 20, 180, 25, 8); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.arc(w - 188, y - 7, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = kart.isPlayer ? '900 19px system-ui, sans-serif' : '700 18px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart.name}`, w - 172, y);
  });

  // Item slot, bottom-left.
  panel(ctx, 18, h - 150, 132, 132, 22);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ITEM · SPACE', 84, h - 122);
  if (player.item) {
    drawItemIcon(ctx, player.item, 84, h - 72, 34);
    ctx.fillStyle = ITEM_INFO[player.item].colour;
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(ITEM_INFO[player.item].short, 84, h - 26);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(84, h - 72, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText('EMPTY', 84, h - 26);
  }

  // Speed + drift charge, bottom-right above the minimap.
  panel(ctx, w - 218, h - 252, 200, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(Math.abs(player.speed) * 0.32)), w - 92, h - 202);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('km/h', w - 34, h - 202);
  if (player.drifting || player.boostTime > 0) {
    const charge = player.boostTime > 0 ? 1 : Math.min(1, player.driftTime / 1.55);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.roundRect(w - 200, h - 192, 164, 10, 5); ctx.fill();
    ctx.fillStyle = player.driftCharge >= 2 || player.boostTime > 0 ? '#ff6ec7' : player.driftCharge >= 1 ? '#ffb02e' : '#3fd2ff';
    ctx.beginPath(); ctx.roundRect(w - 200, h - 192, 164 * charge, 10, 5); ctx.fill();
  }

  drawMinimap(ctx, view, state);

  if (state.banner) {
    ctx.font = '900 74px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(13,17,42,0.85)';
    ctx.strokeText(state.banner, w / 2, h * 0.30);
    ctx.fillStyle = '#ffe94d';
    ctx.fillText(state.banner, w / 2, h * 0.30);
  }
  if (state.message) {
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(13,17,42,0.85)';
    ctx.strokeText(state.message, w / 2, h * 0.30 + 52);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.message, w / 2, h * 0.30 + 52);
  }
}

function drawMinimap(ctx, view, state) {
  const w = 200, h = 140;
  const x = view.width - w - 18, y = view.height - h - 18;
  panel(ctx, x, y, w, h, 16);
  const sx = (w - 24) / WORLD.width, sy = (h - 24) / WORLD.height;
  const px = wx => x + 12 + wx * sx;
  const py = wy => y + 12 + wy * sy;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  state.track.samples.forEach((s, i) => i === 0 ? ctx.moveTo(px(s.x), py(s.y)) : ctx.lineTo(px(s.x), py(s.y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#e8cf96';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(px(state.track.shortcut.ax), py(state.track.shortcut.ay));
  ctx.lineTo(px(state.track.shortcut.bx), py(state.track.shortcut.by));
  ctx.stroke();
  for (const kart of state.karts) {
    ctx.fillStyle = kart.colour;
    ctx.strokeStyle = kart.isPlayer ? '#ffe94d' : 'rgba(10,14,34,0.7)';
    ctx.lineWidth = kart.isPlayer ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.arc(px(kart.x), py(kart.y), kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

export function drawMenu(ctx, view, state) {
  const { width: w, height: h } = view;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(24,16,72,0.42)');
  grad.addColorStop(1, 'rgba(10,20,50,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(13,17,42,0.9)';
  ctx.strokeText('PRISM COAST', w / 2, h * 0.24);
  const title = ctx.createLinearGradient(w / 2 - 330, 0, w / 2 + 330, 0);
  title.addColorStop(0, '#7df9ff'); title.addColorStop(0.5, '#c77dff'); title.addColorStop(1, '#ff6ec7');
  ctx.fillStyle = title;
  ctx.fillText('PRISM COAST', w / 2, h * 0.24);
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.strokeText('KART GRAND PRIX', w / 2, h * 0.24 + 66);
  ctx.fillStyle = '#ffe94d';
  ctx.fillText('KART GRAND PRIX', w / 2, h * 0.24 + 66);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('8 karts · 3 laps · items, drifts and a crystal-gate shortcut', w / 2, h * 0.24 + 116);

  const bw = 340, bh = 76, bx = w / 2 - bw / 2, by = h * 0.58;
  const pulse = 1 + Math.sin(state.time * 4) * 0.02;
  ctx.save();
  ctx.translate(w / 2, by + bh / 2);
  ctx.scale(pulse, pulse);
  const btn = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  btn.addColorStop(0, '#ff8c1a'); btn.addColorStop(1, '#ff4d7e');
  ctx.fillStyle = btn;
  ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 22); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText('▶  START RACE', 0, 14);
  ctx.restore();
  state.startButton = { x: bx, y: by, w: bw, h: bh };

  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('WASD / arrows drive · SHIFT drift (release = boost) · SPACE item', w / 2, h * 0.58 + 138);
  ctx.fillText('P pause · R restart · M mute · click works too', w / 2, h * 0.58 + 174);
}

export function drawResults(ctx, view, state) {
  const { width: w, height: h } = view;
  ctx.fillStyle = 'rgba(10,14,40,0.66)';
  ctx.fillRect(0, 0, w, h);
  const pw = 560, ph = 560;
  const px = w / 2 - pw / 2, py = h / 2 - ph / 2;
  panel(ctx, px, py, pw, ph, 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe94d';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(state.playerPosition === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(state.playerPosition).toUpperCase()}`, w / 2, py + 78);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(`Prism Coast GP · ${formatRaceTime(state.player.finishTime ?? state.raceTime)} · best lap ${state.bestLap ? formatRaceTime(state.bestLap) : '—'}`, w / 2, py + 118);
  state.standings.forEach((kart, i) => {
    const y = py + 168 + i * 42;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,233,77,0.30)';
      ctx.beginPath(); ctx.roundRect(px + 28, y - 30, pw - 56, 40, 12); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.arc(px + 66, y - 10, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${kart.name}`, px + 96, y);
    ctx.textAlign = 'right';
    ctx.font = '700 22px ui-monospace, monospace';
    ctx.fillText(kart.finishTime ? formatRaceTime(kart.finishTime) : '—', px + pw - 44, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click for a rematch', w / 2, py + ph - 30);
}

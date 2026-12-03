// Rendering: themed circuits with boost pads and a pit lane, four car
// silhouettes, weather overlays, a full race HUD (lap counter, speed
// readout, timing tower, tyre wear, minimap) and every menu screen.

import { pointAt } from './tracks.js';
import { CARS, COMPOUNDS, GEARING, statBars } from './cars.js';
import { formatTime, ghostPose } from './race.js';
import { mulberry32 } from './ai.js';

const W = 1280, H = 720;
const sceneryCache = new Map();

function sceneryFor(track) {
  if (sceneryCache.has(track.id)) return sceneryCache.get(track.id);
  const rng = mulberry32(track.id.length * 977 + 31);
  const items = [];
  for (let i = 0; i < 150; i++) {
    const s = (i / 150) * track.length + rng() * 120;
    const side = rng() < 0.5 ? -1 : 1;
    const lat = side * (track.halfW + 64 + rng() * 300);
    const pos = pointAt(track, s, lat);
    items.push({ x: pos.x, y: pos.y, kind: Math.floor(rng() * 3), scale: 0.8 + rng() * 0.7, rot: rng() * 6.28 });
  }
  const puddles = [];
  if (track.weather.kind === 'rain') {
    for (let i = 0; i < 26; i++) {
      const pos = pointAt(track, rng() * track.length, (rng() - 0.5) * track.halfW * 1.3);
      puddles.push({ x: pos.x, y: pos.y, r: 16 + rng() * 30 });
    }
  }
  const data = { items, puddles };
  sceneryCache.set(track.id, data);
  return data;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCarShape(ctx, kind, paint, x, y, ang, scale = 1, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(2, 3, 19, 10, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#14161a';
  const wheel = (wx, wy, ww, wh) => ctx.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
  if (kind === 'formula') { wheel(11, -11, 9, 5); wheel(11, 11, 9, 5); wheel(-12, -12, 10, 6); wheel(-12, 12, 10, 6); }
  else { wheel(10, -10, 8, 4.6); wheel(10, 10, 8, 4.6); wheel(-11, -10, 8, 4.6); wheel(-11, 10, 8, 4.6); }
  ctx.fillStyle = paint;
  if (kind === 'formula') {
    ctx.beginPath();
    ctx.moveTo(21, 0); ctx.lineTo(6, -4); ctx.lineTo(-4, -7); ctx.lineTo(-16, -6); ctx.lineTo(-17, 0); ctx.lineTo(-16, 6); ctx.lineTo(-4, 7); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
    ctx.fillRect(-19, -11, 4, 22);
    ctx.fillStyle = '#1b1e24'; ctx.beginPath(); ctx.ellipse(-3, 0, 5.4, 3.4, 0, 0, 6.283); ctx.fill();
  } else if (kind === 'ev') {
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(10, -8); ctx.lineTo(-12, -9); ctx.lineTo(-18, -5); ctx.lineTo(-18, 5); ctx.lineTo(-12, 9); ctx.lineTo(10, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(140,240,255,0.9)'; ctx.fillRect(-14, -1.4, 26, 2.8);
    ctx.fillStyle = '#141a20'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 4.6, 0, 0, 6.283); ctx.fill();
  } else if (kind === 'hatch') {
    roundRect(ctx, -17, -9.5, 34, 19, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-16, -2, 30, 4);
    ctx.fillStyle = '#1b1e24'; roundRect(ctx, -6, -6.4, 13, 12.8, 4); ctx.fill();
    ctx.fillStyle = paint; ctx.fillRect(-19, -9, 3.4, 18);
  } else {
    roundRect(ctx, -18, -9, 36, 18, 7); ctx.fill();
    ctx.fillStyle = '#1b1e24'; roundRect(ctx, -5, -6.2, 14, 12.4, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(8, -2.2, 9, 4.4);
  }
  ctx.restore();
}

function edgePath(ctx, track, lat) {
  ctx.beginPath();
  const frames = track.frames;
  for (let i = 0; i <= frames.length; i += 3) {
    const f = frames[i % frames.length];
    const x = f.x + f.nx * lat, y = f.y + f.ny * lat;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawTrackWorld(ctx, track, time) {
  const themes = {
    coast: ['#69a85c', '#7db56c'], canyon: ['#c98a5a', '#b97a4c'], city: ['#262b36', '#2e3442'],
    rain: ['#4c6b57', '#55755f'], snow: ['#e6edf4', '#dbe5ef'],
  };
  const [base, patch] = themes[track.theme] ?? themes.coast;
  ctx.fillStyle = base;
  ctx.fillRect(-900, -700, 4800, 3600);
  ctx.fillStyle = patch;
  const rng = mulberry32(99);
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.ellipse(rng() * 3200 - 300, rng() * 2400 - 200, 120 + rng() * 260, 70 + rng() * 140, rng() * 3, 0, 6.283);
    ctx.fill();
  }
  if (track.theme === 'coast') {
    ctx.fillStyle = '#3f7fbf';
    ctx.fillRect(-900, 1900, 4800, 1200);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 26; i++) ctx.fillRect(-700 + i * 190, 1930 + (i % 3) * 26, 90, 5);
  }

  const scenery = sceneryFor(track);
  for (const item of scenery.items) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rot);
    ctx.scale(item.scale, item.scale);
    if (track.theme === 'city') {
      ctx.fillStyle = '#39404f';
      ctx.fillRect(-26, -20, 52, 40);
      ctx.fillStyle = '#ffd98a';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if ((r * 4 + c + item.kind) % 3) ctx.fillRect(-20 + c * 11, -14 + r * 11, 6, 6);
    } else if (track.theme === 'canyon') {
      ctx.fillStyle = '#a86a42';
      ctx.beginPath(); ctx.moveTo(-20, 12); ctx.lineTo(-8, -14); ctx.lineTo(10, -18); ctx.lineTo(22, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a5433'; ctx.fillRect(-8, -4, 16, 5);
    } else if (track.theme === 'snow') {
      ctx.fillStyle = '#3d6b57';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(14, 8); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(7, -10); ctx.lineTo(-7, -10); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = track.theme === 'rain' ? '#3f6b4a' : '#477f3f';
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.283); ctx.fill();
      ctx.fillStyle = track.theme === 'rain' ? '#527f5c' : '#5b9a50';
      ctx.beginPath(); ctx.arc(-6, -5, 11, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#6b4a2f'; ctx.fillRect(-2.4, 8, 4.8, 9);
    }
    ctx.restore();
  }

  ctx.fillStyle = track.theme === 'snow' ? '#b7c6d6' : '#3c4048';
  edgePath(ctx, track, track.halfW + 12);
  ctx.fill();
  ctx.fillStyle = track.theme === 'snow' ? '#8fa6bd' : track.theme === 'city' ? '#454b58' : '#4a4e57';
  edgePath(ctx, track, track.halfW);
  ctx.fill();

  ctx.strokeStyle = '#e8e8ec';
  ctx.lineWidth = 6;
  edgePath(ctx, track, track.halfW); ctx.stroke();
  edgePath(ctx, track, -track.halfW); ctx.stroke();
  ctx.strokeStyle = '#d23b2e';
  ctx.lineWidth = 6;
  ctx.setLineDash([30, 30]);
  edgePath(ctx, track, track.halfW); ctx.stroke();
  edgePath(ctx, track, -track.halfW); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 30]);
  edgePath(ctx, track, 0); ctx.stroke();
  ctx.setLineDash([]);

  for (const puddle of scenery.puddles) {
    ctx.fillStyle = 'rgba(150,195,230,0.55)';
    ctx.beginPath(); ctx.ellipse(puddle.x, puddle.y, puddle.r, puddle.r * 0.55, 0.4, 0, 6.283); ctx.fill();
  }

  const pitA = pointAt(track, track.pit.s0 * track.length, track.pit.lat0 - 4);
  const pitB = pointAt(track, track.pit.s1 * track.length, track.pit.lat0 - 4);
  const pitC = pointAt(track, track.pit.s1 * track.length, track.pit.lat1 + 8);
  const pitD = pointAt(track, track.pit.s0 * track.length, track.pit.lat1 + 8);
  ctx.fillStyle = '#5a6270';
  ctx.beginPath();
  ctx.moveTo(pitA.x, pitA.y); ctx.lineTo(pitB.x, pitB.y); ctx.lineTo(pitC.x, pitC.y); ctx.lineTo(pitD.x, pitD.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px system-ui';
  ctx.save();
  const pitMid = pointAt(track, 0.995 * track.length, track.halfW + 22);
  ctx.translate(pitMid.x, pitMid.y);
  ctx.rotate(pitMid.ang);
  ctx.textAlign = 'center';
  ctx.fillText('PIT', 0, 6);
  ctx.restore();

  const start = pointAt(track, 0, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.ang);
  const sq = 11;
  for (let r = 0; r < Math.floor(track.halfW * 2 / sq); r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#f2f2f2' : '#16181d';
      ctx.fillRect(-sq + c * sq, -track.halfW + r * sq, sq, sq);
    }
  }
  ctx.restore();

  for (const pad of track.pads) {
    const p = pointAt(track, pad.s, pad.lat);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang);
    const pulse = 0.65 + Math.sin(time * 5 + pad.s) * 0.3;
    ctx.fillStyle = `rgba(46,230,255,${pulse})`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-16 + i * 13, -13);
      ctx.lineTo(-4 + i * 13, 0);
      ctx.lineTo(-16 + i * 13, 13);
      ctx.lineTo(-10 + i * 13, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMinimap(ctx, race, x, y, w, h) {
  const track = race.track;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const f of track.frames) {
    minX = Math.min(minX, f.x); maxX = Math.max(maxX, f.x);
    minY = Math.min(minY, f.y); maxY = Math.max(maxY, f.y);
  }
  const sx = w / (maxX - minX), sy = h / (maxY - minY);
  const scale = Math.min(sx, sy);
  const ox = x + (w - (maxX - minX) * scale) / 2, oy = y + (h - (maxY - minY) * scale) / 2;
  ctx.fillStyle = 'rgba(10,13,18,0.72)';
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.frames.forEach((f, i) => {
    const px = ox + (f.x - minX) * scale, py = oy + (f.y - minY) * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  for (const entry of race.entries) {
    ctx.fillStyle = entry.isPlayer ? '#ffffff' : entry.paint;
    ctx.beginPath();
    ctx.arc(ox + (entry.car.x - minX) * scale, oy + (entry.car.y - minY) * scale, entry.isPlayer ? 4.4 : 3.2, 0, 6.283);
    ctx.fill();
  }
}

export function drawRace(ctx, state) {
  const { race, particles, time } = state;
  const player = race.entries.find((e) => e.isPlayer);
  const car = player.car;
  const zoom = Math.max(0.7, Math.min(1.08, 1.12 - car.speed / 1050));
  const cx = car.x + car.vx * 0.32;
  const cy = car.y + car.vy * 0.32;
  const shake = car.scraping ? (Math.random() - 0.5) * 5 : 0;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(zoom, 0, 0, zoom, W / 2 - cx * zoom + shake, H / 2 - cy * zoom + shake);

  drawTrackWorld(ctx, race.track, time);

  const ghost = state.save?.ghosts?.[race.track.id];
  if (ghost && race.phase === 'racing') {
    const pose = ghostPose(ghost, race.raceTime - player.lapStart);
    if (pose) drawCarShape(ctx, player.carDef.kind, '#bfe3ff', pose.x, pose.y, pose.ang, 1.24, 0.34);
  }

  for (const entry of race.entries) {
    drawCarShape(ctx, entry.carDef.kind, entry.paint, entry.car.x, entry.car.y, entry.car.ang, 1.24);
    if (!entry.isPlayer) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = 'bold 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(entry.name, entry.car.x, entry.car.y - 24);
    }
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const camForParticles = { x: cx - W / (2 * zoom), y: cy - H / (2 * zoom), zoom };
  state.drawParticles(ctx, particles, camForParticles);

  if (race.track.theme === 'city') {
    ctx.fillStyle = 'rgba(5,8,20,0.34)';
    ctx.fillRect(0, 0, W, H);
    for (const entry of race.entries) {
      const sx = W / 2 + (entry.car.x - cx) * zoom, sy = H / 2 + (entry.car.y - cy) * zoom;
      const grad = ctx.createRadialGradient(sx, sy, 10, sx, sy, 190);
      grad.addColorStop(0, 'rgba(255,240,190,0.30)');
      grad.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(sx, sy, 190, 0, 6.283); ctx.fill();
    }
  }
  if (race.track.weather.kind === 'rain') {
    ctx.strokeStyle = 'rgba(180,210,240,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173 + time * 620) % (W + 80)) - 40;
      const y = ((i * 271 + time * 980) % (H + 60)) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 17);
    }
    ctx.stroke();
  }
  if (race.track.weather.kind === 'snow') {
    const grad = ctx.createLinearGradient(0, 0, 0, 210);
    grad.addColorStop(0, 'rgba(70,255,190,0.20)');
    grad.addColorStop(0.55, 'rgba(120,90,255,0.12)');
    grad.addColorStop(1, 'rgba(120,90,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 210);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const x = ((i * 197 + time * 60) % W);
      const y = ((i * 149 + time * 120) % H);
      ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.283); ctx.fill();
    }
  }
  if (car.speed > 250) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.4, (car.speed - 250) / 320)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283 + time * 2;
      const r0 = 330, r1 = 420;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
      ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
      ctx.stroke();
    }
  }

  drawHud(ctx, state, player);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(9,12,18,0.74)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.stroke();
}

function drawHud(ctx, state, player) {
  const { race } = state;
  const car = player.car;
  ctx.textAlign = 'left';

  panel(ctx, 18, 16, 252, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui';
  ctx.fillText(`LAP ${Math.min(race.laps, player.lap + 1)}/${race.laps}`, 34, 56);
  ctx.font = 'bold 24px system-ui';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`POS ${player.position}/${race.entries.length}`, 158, 56);
  ctx.font = '15px system-ui';
  ctx.fillStyle = '#d7dde8';
  ctx.fillText(`Time ${formatTime(race.raceTime)}`, 34, 84);
  ctx.fillText(`Best ${formatTime(player.bestLap)}`, 34, 106);
  ctx.fillText(`Last ${formatTime(player.lapTimes[player.lapTimes.length - 1] ?? Infinity)}`, 150, 106);

  panel(ctx, 1006, 16, 256, 34 + race.entries.length * 24);
  ctx.font = 'bold 14px system-ui';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(race.track.name.toUpperCase(), 1022, 40);
  const sorted = [...race.entries].sort((a, b) => a.position - b.position);
  sorted.forEach((entry, i) => {
    const y = 66 + i * 24;
    if (entry.isPlayer) { ctx.fillStyle = 'rgba(255,210,62,0.18)'; ctx.fillRect(1014, y - 15, 240, 21); }
    ctx.fillStyle = entry.paint;
    ctx.fillRect(1022, y - 10, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui';
    ctx.fillText(`${entry.position}. ${entry.name}`, 1040, y);
    ctx.textAlign = 'right';
    ctx.fillText(entry.gapText, 1246, y);
    ctx.textAlign = 'left';
  });

  panel(ctx, 18, 552, 272, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui';
  ctx.fillText(`TYRES · ${COMPOUNDS[state.tune.compound].name.split(' ')[0].toUpperCase()}`, 34, 580);
  const wearW = 240;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 34, 590, wearW, 16, 8); ctx.fill();
  const fresh = 1 - car.wear;
  ctx.fillStyle = fresh > 0.55 ? '#39b06b' : fresh > 0.28 ? '#f2b134' : '#e2483d';
  roundRect(ctx, 34, 590, Math.max(8, wearW * fresh), 16, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui';
  ctx.fillText(`${Math.round(fresh * 100)}% grip left`, 34, 628);
  ctx.fillText(`Drift score ${Math.floor(car.driftScore)}`, 34, 652);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 34, 662, wearW, 12, 6); ctx.fill();
  ctx.fillStyle = '#2ee6ff';
  roundRect(ctx, 34, 662, Math.max(4, wearW * car.driftCharge), 12, 6); ctx.fill();
  ctx.font = '12px system-ui';
  ctx.fillStyle = '#aeb8c6';
  ctx.fillText('drift charge → boost on exit', 34, 692);

  panel(ctx, 1026, 552, 236, 150);
  const kmh = Math.round(Math.abs(car.vf) * 0.44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), 1180, 622);
  ctx.font = 'bold 17px system-ui';
  ctx.fillText('km/h', 1246, 622);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 1042, 640, 204, 13, 6); ctx.fill();
  ctx.fillStyle = car.boosting ? '#2ee6ff' : '#5b8def';
  roundRect(ctx, 1042, 640, 204 * Math.min(1, Math.abs(car.vf) / 380), 13, 6); ctx.fill();
  ctx.font = 'bold 14px system-ui';
  ctx.fillStyle = car.boosting ? '#2ee6ff' : '#d7dde8';
  ctx.fillText(car.boosting ? 'BOOST!' : 'speed', 1042, 678);

  drawMinimap(ctx, race, 545, 556, 190, 128);

  const total = race.laps * race.track.length;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 290, 20, 700, 7, 4); ctx.fill();
  for (const entry of race.entries) {
    const p = Math.max(0, Math.min(1, entry.car.sUnwrapped / total));
    ctx.fillStyle = entry.isPlayer ? '#ffffff' : entry.paint;
    ctx.beginPath(); ctx.arc(290 + p * 700, 23.5, entry.isPlayer ? 6 : 4.4, 0, 6.283); ctx.fill();
  }

  if (state.sectorFlashT > 0 && race.lastSectorDelta !== null && isFinite(race.lastSectorDelta)) {
    ctx.font = 'bold 22px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = race.lastSectorDelta <= 0 ? '#39b06b' : '#e2483d';
    ctx.fillText(`SECTOR ${race.lastSectorDelta <= 0 ? '' : '+'}${race.lastSectorDelta.toFixed(2)}s`, W / 2, 70);
    ctx.textAlign = 'left';
  }

  if (car.inPit && race.phase === 'racing') {
    panel(ctx, 490, 92, 300, 54);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 17px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(car.wear > 0.02 ? 'PIT — CHANGING TYRES…' : 'PIT — TYRES FRESH', W / 2, 116);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, 520, 124, 240, 9, 5); ctx.fill();
    ctx.fillStyle = '#39b06b';
    roundRect(ctx, 520, 124, 240 * Math.min(1, car.pitT / 1.6), 9, 5); ctx.fill();
    ctx.textAlign = 'left';
  }

  if (player.wrongWay && race.phase === 'racing') {
    ctx.fillStyle = '#e2483d';
    ctx.font = 'bold 34px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('WRONG WAY!', W / 2, 150);
    ctx.textAlign = 'left';
  }

  if (race.bannerT > 0 && race.banner) {
    ctx.font = 'bold 46px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(race.banner, W / 2 + 3, 203);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(race.banner, W / 2, 200);
    ctx.textAlign = 'left';
  }

  if (race.phase === 'countdown') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < race.lights ? '#e2483d' : 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(W / 2 - 66 + i * 44, 120, 16, 0, 6.283); ctx.fill();
    }
    panel(ctx, 490, 150, 300, 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('HOLD GAS — KEEP REVS IN THE GREEN', W / 2, 172);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 515, 182, 250, 16, 8); ctx.fill();
    ctx.fillStyle = '#39b06b';
    roundRect(ctx, 515 + 250 * 0.55, 182, 250 * 0.31, 16, 6); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(515 + 250 * player.rev - 2, 178, 4, 24);
    ctx.textAlign = 'left';
  }
}

function drawButton(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  const hover = opts.mouse && opts.mouse.x >= x && opts.mouse.x <= x + w && opts.mouse.y >= y && opts.mouse.y <= y + h;
  ctx.fillStyle = opts.active ? '#f2b134' : hover ? '#2c3a4f' : '#1d2736';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = opts.active ? '#ffd98a' : 'rgba(255,255,255,0.25)';
  ctx.stroke();
  ctx.fillStyle = opts.active ? '#1a1405' : '#ffffff';
  ctx.font = `bold ${opts.font ?? 18}px system-ui`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  ctx.textAlign = 'left';
  buttons.push({ id, x, y, w, h });
}

function menuBackground(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#101826');
  grad.addColorStop(1, '#0b0e14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const track = state.tracks[state.sel.trackIdx];
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.translate(120, 90);
  ctx.scale(0.42, 0.42);
  drawTrackWorld(ctx, track, state.time);
  ctx.restore();
}

function medalDot(ctx, medal, x, y) {
  const colors = { gold: '#ffd23e', silver: '#cfd6de', bronze: '#d08a4e' };
  ctx.fillStyle = medal ? colors[medal] : 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#10131a';
  ctx.font = 'bold 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(medal ? medal[0].toUpperCase() : '–', x, y + 4);
  ctx.textAlign = 'left';
}

export function drawMenu(ctx, state) {
  const buttons = [];
  const mouse = state.input.mouse;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  menuBackground(ctx, state);

  if (state.screen === 'title') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 62px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('APEX DRIFT GP', W / 2, 150);
    ctx.fillStyle = '#2ee6ff';
    ctx.font = 'bold 34px system-ui';
    ctx.fillText('T U R B O', W / 2, 196);
    ctx.fillStyle = '#d7dde8';
    ctx.font = '18px system-ui';
    ctx.fillText('5 tracks · 4 cars · boost pads · tyre wear & pit stops · medals · garage tunes', W / 2, 236);
    ctx.textAlign = 'left';
    drawButton(ctx, buttons, 'quick', 490, 280, 300, 56, 'QUICK RACE', { mouse });
    drawButton(ctx, buttons, 'champ', 490, 352, 300, 56, 'CHAMPIONSHIP · 5 ROUNDS', { mouse });
    drawButton(ctx, buttons, 'garage', 490, 424, 300, 56, 'GARAGE', { mouse });
    drawButton(ctx, buttons, 'howto', 490, 496, 300, 56, state.showHowTo ? 'HIDE CONTROLS' : 'HOW TO PLAY', { mouse });
    if (state.showHowTo) {
      panel(ctx, 330, 570, 620, 118);
      ctx.fillStyle = '#d7dde8';
      ctx.font = '16px system-ui';
      ctx.fillText('Drive: Arrow keys / WASD · Drift + boost charge: hold Space · Pause: P · Mute: M', 356, 602);
      ctx.fillText('Hit the cyan boost pads. Drifting eats tyres — dive into the PIT lane by the start', 356, 630);
      ctx.fillText('line and slow down for fresh rubber. Beat the medal lap times on all 5 tracks!', 356, 658);
    }
  }

  if (state.screen === 'tracks') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui';
    ctx.fillText(state.sel.mode === 'champ' ? 'CHAMPIONSHIP — ROUND 1 TRACK' : 'CHOOSE YOUR TRACK', 70, 76);
    state.tracks.forEach((track, i) => {
      const x = 70 + (i % 3) * 390, y = 110 + Math.floor(i / 3) * 252;
      const active = state.sel.trackIdx === i;
      ctx.fillStyle = active ? '#26334a' : '#171f2d';
      roundRect(ctx, x, y, 360, 224, 14); ctx.fill();
      ctx.strokeStyle = active ? '#2ee6ff' : 'rgba(255,255,255,0.16)';
      ctx.stroke();
      ctx.save();
      ctx.translate(x + 18, y + 52);
      ctx.scale(0.115, 0.115);
      ctx.globalAlpha = 0.95;
      drawTrackWorld(ctx, track, state.time);
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui';
      ctx.fillText(track.name, x + 20, y + 36);
      ctx.font = '14px system-ui';
      ctx.fillStyle = '#aeb8c6';
      ctx.fillText(`${track.def.place} · ${track.weather.kind === 'dry' ? 'dry' : track.weather.kind}`, x + 20, y + 200);
      const best = state.save.bestLaps[track.id];
      ctx.fillText(best ? `Best lap ${formatTime(best)}` : 'No lap yet', x + 150, y + 200);
      medalDot(ctx, state.save.medals[track.id] ?? null, x + 330, y + 30);
      buttons.push({ id: `track:${i}`, x, y, w: 360, h: 224 });
    });
    drawButton(ctx, buttons, 'back', 70, 640, 160, 50, 'BACK', { mouse });
    drawButton(ctx, buttons, 'toCars', 1010, 640, 200, 50, 'CHOOSE CAR →', { mouse, active: true });
  }

  if (state.screen === 'cars') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui';
    ctx.fillText('CHOOSE YOUR CAR', 70, 76);
    CARS.forEach((carDef, i) => {
      const x = 60 + i * 305, y = 110;
      const active = state.sel.carIdx === i;
      ctx.fillStyle = active ? '#26334a' : '#171f2d';
      roundRect(ctx, x, y, 280, 330, 14); ctx.fill();
      ctx.strokeStyle = active ? '#2ee6ff' : 'rgba(255,255,255,0.16)';
      ctx.stroke();
      drawCarShape(ctx, carDef.kind, carDef.paints[active ? state.sel.paintIdx % carDef.paints.length : 0], x + 140, y + 86, -0.35, 2.6);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(carDef.name, x + 140, y + 150);
      ctx.textAlign = 'left';
      ctx.font = '13px system-ui';
      ctx.fillStyle = '#aeb8c6';
      const words = carDef.desc.split(' ');
      let line = '', ly = y + 174;
      for (const word of words) {
        if ((line + ' ' + word).length > 34) { ctx.fillText(line, x + 18, ly); ly += 17; line = word; }
        else line = line ? line + ' ' + word : word;
      }
      if (line) ctx.fillText(line, x + 18, ly);
      statBars(carDef).forEach(([label, v], j) => {
        const by = y + 228 + j * 19;
        ctx.fillStyle = '#d7dde8';
        ctx.font = '12px system-ui';
        ctx.fillText(label, x + 18, by + 4);
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        roundRect(ctx, x + 66, by - 6, 196, 9, 4); ctx.fill();
        ctx.fillStyle = '#2ee6ff';
        roundRect(ctx, x + 66, by - 6, 196 * Math.min(1, v), 9, 4); ctx.fill();
      });
      buttons.push({ id: `car:${i}`, x, y, w: 280, h: 330 });
    });
    const carDef = CARS[state.sel.carIdx];
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui';
    ctx.fillText('PAINT', 70, 492);
    carDef.paints.forEach((paint, i) => {
      ctx.fillStyle = paint;
      ctx.beginPath(); ctx.arc(150 + i * 46, 486, 16, 0, 6.283); ctx.fill();
      if (i === state.sel.paintIdx % carDef.paints.length) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(150 + i * 46, 486, 20, 0, 6.283); ctx.stroke();
      }
      buttons.push({ id: `paint:${i}`, x: 130 + i * 46, y: 466, w: 40, h: 40 });
    });
    ctx.fillText('DIFFICULTY', 70, 552);
    ['rookie', 'pro', 'apex'].forEach((id, i) => {
      drawButton(ctx, buttons, `diff:${id}`, 200 + i * 160, 524, 146, 46, id.toUpperCase(), { mouse, active: state.sel.difficulty === id, font: 15 });
    });
    drawButton(ctx, buttons, 'back', 70, 640, 160, 50, 'BACK', { mouse });
    drawButton(ctx, buttons, 'start', 960, 630, 260, 58, 'START RACE', { mouse, active: true });
  }

  if (state.screen === 'garage') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui';
    ctx.fillText('GARAGE', 70, 76);
    const carDef = CARS[state.sel.carIdx];
    panel(ctx, 70, 100, 520, 300);
    drawCarShape(ctx, carDef.kind, carDef.paints[state.sel.paintIdx % carDef.paints.length], 180, 190, -0.3, 3.2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui';
    ctx.fillText(carDef.name, 280, 150);
    statBars(carDef).forEach(([label, v], j) => {
      const by = 186 + j * 26;
      ctx.fillStyle = '#d7dde8';
      ctx.font = '14px system-ui';
      ctx.fillText(label, 280, by + 5);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      roundRect(ctx, 350, by - 7, 210, 11, 5); ctx.fill();
      ctx.fillStyle = '#2ee6ff';
      roundRect(ctx, 350, by - 7, 210 * Math.min(1, v), 11, 5); ctx.fill();
    });
    ctx.font = 'bold 16px system-ui';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TYRE COMPOUND', 90, 348);
    drawButton(ctx, buttons, 'compound:soft', 90, 360, 160, 44, 'SOFT', { mouse, active: state.tune.compound === 'soft', font: 15 });
    drawButton(ctx, buttons, 'compound:hard', 266, 360, 160, 44, 'HARD', { mouse, active: state.tune.compound === 'hard', font: 15 });
    ctx.font = '13px system-ui';
    ctx.fillStyle = '#aeb8c6';
    ctx.fillText(COMPOUNDS[state.tune.compound].desc, 90, 392);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui';
    ctx.fillText('GEARING', 90, 440);
    drawButton(ctx, buttons, 'gearing:short', 90, 452, 160, 44, 'SHORT', { mouse, active: state.tune.gearing === 'short', font: 15 });
    drawButton(ctx, buttons, 'gearing:long', 266, 452, 160, 44, 'LONG', { mouse, active: state.tune.gearing === 'long', font: 15 });
    ctx.font = '13px system-ui';
    ctx.fillStyle = '#aeb8c6';
    ctx.fillText(GEARING[state.tune.gearing].desc, 90, 484);
    drawButton(ctx, buttons, 'garageCar', 90, 520, 336, 48, 'CHANGE CAR', { mouse, font: 15 });

    panel(ctx, 630, 100, 580, 420);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui';
    ctx.fillText('MEDALS & BEST LAPS', 656, 140);
    state.tracks.forEach((track, i) => {
      const y = 178 + i * 62;
      medalDot(ctx, state.save.medals[track.id] ?? null, 676, y);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px system-ui';
      ctx.fillText(track.name, 700, y + 6);
      ctx.font = '13px system-ui';
      ctx.fillStyle = '#aeb8c6';
      const best = state.save.bestLaps[track.id];
      ctx.fillText(`Best ${best ? formatTime(best) : '--:--.-'}`, 700, y + 28);
      ctx.fillText(`Gold ${track.medals.gold.toFixed(1)}s · Silver ${track.medals.silver.toFixed(1)}s · Bronze ${track.medals.bronze.toFixed(1)}s`, 880, y + 6);
    });
    if (state.champ) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 17px system-ui';
      ctx.fillText(`Championship: round ${state.champ.round + 1}/5 · your points ${state.champ.points.YOU ?? 0}`, 656, 500);
    }
    drawButton(ctx, buttons, 'back', 70, 640, 160, 50, 'BACK', { mouse });
    drawButton(ctx, buttons, 'toTracks', 1010, 640, 200, 50, 'RACE →', { mouse, active: true });
  }

  if (state.screen === 'pause') {
    ctx.fillStyle = 'rgba(5,8,14,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, 240);
    ctx.textAlign = 'left';
    drawButton(ctx, buttons, 'resume', 490, 290, 300, 54, 'RESUME', { mouse });
    drawButton(ctx, buttons, 'restart', 490, 360, 300, 54, 'RESTART RACE', { mouse });
    drawButton(ctx, buttons, 'quit', 490, 430, 300, 54, 'QUIT TO TITLE', { mouse });
  }

  if (state.screen === 'results') {
    const race = state.race;
    const player = race.entries.find((e) => e.isPlayer);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(player.position === 1 ? '🏆 YOU WIN!' : `FINISHED ${player.position}${['st', 'nd', 'rd'][player.position - 1] ?? 'th'}`, W / 2, 110);
    ctx.textAlign = 'left';
    const medal = state.lastMedal;
    if (medal) {
      ctx.font = 'bold 22px system-ui';
      ctx.fillStyle = medal === 'gold' ? '#ffd23e' : medal === 'silver' ? '#cfd6de' : '#d08a4e';
      ctx.textAlign = 'center';
      ctx.fillText(`${medal.toUpperCase()} MEDAL — best lap ${formatTime(player.bestLap)} on ${race.track.name}`, W / 2, 148);
      ctx.textAlign = 'left';
    }
    panel(ctx, 290, 176, 700, 64 + race.entries.length * 42);
    const sorted = [...race.entries].sort((a, b) => a.position - b.position);
    sorted.forEach((entry, i) => {
      const y = 224 + i * 42;
      if (entry.isPlayer) { ctx.fillStyle = 'rgba(255,210,62,0.16)'; ctx.fillRect(306, y - 24, 668, 34); }
      ctx.fillStyle = entry.paint;
      ctx.fillRect(322, y - 16, 14, 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px system-ui';
      ctx.fillText(`${entry.position}. ${entry.name} · ${entry.carDef.name}`, 348, y);
      ctx.textAlign = 'right';
      ctx.font = '16px system-ui';
      ctx.fillText(`best ${formatTime(entry.bestLap)}`, 800, y);
      ctx.fillText(entry.position === 1 ? formatTime(entry.finishTime) : `+${(entry.finishTime - sorted[0].finishTime).toFixed(1)}s`, 920, y);
      if (state.champ) ctx.fillText(`${entry.points} pts`, 972, y);
      ctx.textAlign = 'left';
    });
    if (state.champ) {
      const standings = Object.entries(state.champ.points).sort((a, b) => b[1] - a[1]);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 18px system-ui';
      ctx.fillText(state.champ.round >= 5 ? 'FINAL CHAMPIONSHIP STANDINGS' : `CHAMPIONSHIP AFTER ROUND ${state.champ.round}`, 330, 540);
      ctx.fillStyle = '#d7dde8';
      ctx.font = '16px system-ui';
      standings.forEach(([name, pts], i) => ctx.fillText(`${i + 1}. ${name} — ${pts} pts`, 330 + (i % 3) * 230, 570 + Math.floor(i / 3) * 26));
      if (state.champ.round < 5) drawButton(ctx, buttons, 'nextRound', 760, 626, 260, 54, `NEXT: ${state.tracks[state.champ.round].name.toUpperCase()}`, { mouse, active: true, font: 15 });
      else drawButton(ctx, buttons, 'again', 760, 626, 260, 54, 'NEW CHAMPIONSHIP', { mouse, active: true, font: 15 });
    } else {
      drawButton(ctx, buttons, 'again', 760, 626, 260, 54, 'RACE AGAIN', { mouse, active: true });
    }
    drawButton(ctx, buttons, 'quit', 300, 626, 220, 54, 'TITLE', { mouse });
  }

  return buttons;
}

export function drawTouchButtons(ctx, input) {
  if (!('ontouchstart' in window)) return;
  for (const b of input.touchButtons) {
    ctx.fillStyle = 'rgba(20,28,40,0.55)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 5);
    ctx.textAlign = 'left';
  }
}

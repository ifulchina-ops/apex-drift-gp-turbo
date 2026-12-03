// Particles and persistent skid marks: drift smoke, scrape sparks,
// boost flames, rain spray, finish confetti. All drawn on the game canvas.

export function makeParticles() {
  return { puffs: [], sparks: [], confetti: [], skids: [] };
}

export function spawnDriftSmoke(p, car) {
  const backX = car.x - Math.cos(car.ang) * 14;
  const backY = car.y - Math.sin(car.ang) * 14;
  p.puffs.push({ x: backX, y: backY, vx: -car.vx * 0.12, vy: -car.vy * 0.12, life: 0.7, max: 0.7, r: 7, kind: 'smoke' });
  p.skids.push({ x: backX, y: backY, life: 22 });
  if (p.skids.length > 1400) p.skids.splice(0, p.skids.length - 1400);
}

export function spawnSpray(p, car) {
  const backX = car.x - Math.cos(car.ang) * 16;
  const backY = car.y - Math.sin(car.ang) * 16;
  p.puffs.push({ x: backX, y: backY, vx: -car.vx * 0.3, vy: -car.vy * 0.3, life: 0.45, max: 0.45, r: 5, kind: 'spray' });
}

export function spawnSparks(p, car) {
  for (let i = 0; i < 5; i++) {
    p.sparks.push({
      x: car.x, y: car.y,
      vx: -car.vx * 0.25 + (Math.random() - 0.5) * 160,
      vy: -car.vy * 0.25 + (Math.random() - 0.5) * 160,
      life: 0.32,
    });
  }
}

export function spawnBoostFlame(p, car) {
  const backX = car.x - Math.cos(car.ang) * 18;
  const backY = car.y - Math.sin(car.ang) * 18;
  p.puffs.push({ x: backX, y: backY, vx: -Math.cos(car.ang) * 130, vy: -Math.sin(car.ang) * 130, life: 0.24, max: 0.24, r: 6, kind: 'flame' });
}

export function spawnConfetti(p, x, y) {
  const colors = ['#e2483d', '#ffd23e', '#39b06b', '#2f7fe0', '#ff7ac8'];
  for (let i = 0; i < 90; i++) {
    p.confetti.push({
      x, y, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 260 - 40,
      life: 2.2 + Math.random(), color: colors[i % colors.length], rot: Math.random() * 6.28,
    });
  }
}

export function updateParticles(p, dt) {
  for (const puff of p.puffs) { puff.life -= dt; puff.x += puff.vx * dt; puff.y += puff.vy * dt; puff.r += dt * 16; }
  p.puffs = p.puffs.filter((q) => q.life > 0);
  for (const s of p.sparks) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  p.sparks = p.sparks.filter((q) => q.life > 0);
  for (const c of p.confetti) { c.life -= dt; c.vy += 300 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += dt * 6; }
  p.confetti = p.confetti.filter((q) => q.life > 0);
  for (const s of p.skids) s.life -= dt;
  p.skids = p.skids.filter((q) => q.life > 0);
}

export function drawParticles(ctx, p, cam) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.fillStyle = 'rgba(12,12,16,0.5)';
  for (const s of p.skids) {
    ctx.globalAlpha = Math.min(0.5, s.life / 22);
    ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  for (const puff of p.puffs) {
    const a = Math.max(0, puff.life / puff.max);
    if (puff.kind === 'flame') ctx.fillStyle = `rgba(255,${140 + Math.floor(a * 90)},40,${a * 0.85})`;
    else if (puff.kind === 'spray') ctx.fillStyle = `rgba(190,215,235,${a * 0.5})`;
    else ctx.fillStyle = `rgba(225,228,232,${a * 0.42})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.r, 0, 6.283);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,205,80,0.95)';
  ctx.lineWidth = 1.6;
  for (const s of p.sparks) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
    ctx.stroke();
  }
  for (const c of p.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
  ctx.restore();
}

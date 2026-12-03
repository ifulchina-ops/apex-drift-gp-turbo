// AI rivals: curvature-aware braking, a racing line through apexes,
// committed overtakes, one defensive move per lap, occasional mistakes,
// gentle rubber-banding and pit stops when the tyres are gone.

import { pointAt, curvatureAhead } from './tracks.js';

export const DIFFICULTIES = {
  rookie: { id: 'rookie', name: 'Rookie', top: 0.9, latAccel: 1250, mistake: 0.16, rubber: 0.05 },
  pro: { id: 'pro', name: 'Pro', top: 0.97, latAccel: 1520, mistake: 0.08, rubber: 0.03 },
  apex: { id: 'apex', name: 'Apex', top: 1.02, latAccel: 1720, mistake: 0.04, rubber: 0.015 },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export function makeAiBrain(seed) {
  return { rng: mulberry32(seed), mistakeT: 0, commitT: 0, commitLat: 0, defendedLap: -1, cornerKey: -1, pitMode: false };
}

export function aiInput(car, entry, race, dt) {
  const track = race.track;
  const brain = entry.brain;
  const diff = race.difficulty;
  const speed = Math.abs(car.vf);

  if (car.wear > 0.8) brain.pitMode = true;
  if (brain.pitMode && car.wear < 0.05) brain.pitMode = false;

  const curv = curvatureAhead(track, car.s, 300);
  let latLine = Math.max(-track.halfW * 0.52, Math.min(track.halfW * 0.52, -curv * 5200));

  const cornerKey = Math.floor(car.sUnwrapped / 420);
  if (cornerKey !== brain.cornerKey) {
    brain.cornerKey = cornerKey;
    if (Math.abs(curv) > 0.004 && brain.rng() < diff.mistake) brain.mistakeT = 0.85;
  }
  if (brain.mistakeT > 0) {
    brain.mistakeT -= dt;
    latLine += Math.sign(curv || 1) * 26;
  }

  let ahead = null, behind = null;
  for (const other of race.entries) {
    if (other === entry || other.car.finished) continue;
    const gap = other.car.sUnwrapped - car.sUnwrapped;
    if (gap > 0 && gap < 78 && Math.abs(other.car.lat - car.lat) < 40) ahead = other;
    if (gap < 0 && gap > -52 && Math.abs(other.car.lat - car.lat) < 44) behind = other;
  }
  if (brain.commitT > 0) {
    brain.commitT -= dt;
    latLine = brain.commitLat;
  } else if (ahead) {
    brain.commitLat = Math.max(-track.halfW * 0.6, Math.min(track.halfW * 0.6, car.lat <= ahead.car.lat ? ahead.car.lat - 46 : ahead.car.lat + 46));
    brain.commitT = 1.1;
    latLine = brain.commitLat;
  } else if (behind && brain.defendedLap !== entry.lap) {
    brain.defendedLap = entry.lap;
    latLine = Math.max(-track.halfW * 0.55, Math.min(track.halfW * 0.55, -Math.sign(curv || 1) * track.halfW * 0.42));
  }

  let vTarget = car.stats.topSpeed * diff.top;
  const latAccel = diff.latAccel * car.stats.grip * track.weather.grip * (1 - 0.3 * car.wear);
  for (let d = 30; d <= 320; d += 42) {
    const p = pointAt(track, car.s + d, 0);
    const vAllow = Math.sqrt(latAccel / Math.max(0.0006, Math.abs(p.curv)));
    const reachable = Math.sqrt(vAllow * vAllow + 2 * 430 * d);
    if (reachable < vTarget) vTarget = reachable;
  }
  if (brain.mistakeT > 0) vTarget *= 1.09;

  const player = race.entries.find((e) => e.isPlayer);
  if (player && !entry.isPlayer) {
    const gap = car.sUnwrapped - player.car.sUnwrapped;
    if (gap > 240) vTarget *= 1 - diff.rubber;
    else if (gap < -240) vTarget *= 1 + diff.rubber;
  }

  if (brain.pitMode) {
    const nearPit = car.sFrac > 0.88 || car.sFrac < 0.05;
    if (nearPit) {
      latLine = track.halfW + 22;
      vTarget = Math.min(vTarget, 118);
    }
  }

  const lookahead = 64 + speed * 0.6;
  const target = pointAt(track, car.s + lookahead, latLine);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(desired, car.ang) * 2.4));

  let throttle = 0.25;
  if (speed < vTarget - 7) throttle = 1;
  else if (speed > vTarget + 16) throttle = -0.85;
  const handbrake = Math.abs(curv) > 0.011 && speed > vTarget * 1.18 && speed > 190;
  return { throttle, steer, handbrake };
}

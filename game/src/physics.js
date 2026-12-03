// Arcade car physics: velocity is decomposed in the heading basis so grip,
// drifting, tyre wear, boost pads and pit stops all act on real quantities.
// Pure and DOM-free so the headless test can simulate whole races.

import { nearestFrame, barrierLimit, inPitZone } from './tracks.js';

export function makeCarState(x, y, ang, stats) {
  return {
    x, y, ang, vx: 0, vy: 0, stats,
    idx: 0, s: 0, sFrac: 0, lat: 0, sUnwrapped: 0,
    wear: 0, boostT: 0, boosting: false, padCd: 0,
    driftCharge: 0, driftScore: 0, drifting: false, slip: 0,
    offroad: false, scraping: false, pitT: 0, inPit: false,
    speed: 0, vf: 0, wheelspinT: 0,
  };
}

export function stepCar(car, input, dt, track, events) {
  const st = car.stats;
  const fx = Math.cos(car.ang), fy = Math.sin(car.ang);
  const rx = -fy, ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vl = car.vx * rx + car.vy * ry;

  const frameInfo = nearestFrame(track, car.x, car.y, car.idx);
  const prevS = car.s;
  car.idx = frameInfo.idx;
  car.s = frameInfo.s;
  car.lat = frameInfo.lat;
  let ds = car.s - prevS;
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  car.sUnwrapped += ds;
  car.sFrac = ((car.s % track.length) + track.length) % track.length / track.length;
  car.offroad = Math.abs(car.lat) > track.halfW;

  const weatherGrip = track.weather.grip;
  const wearGrip = 1 - 0.38 * car.wear;
  const speedFactor = Math.min(1, Math.abs(vf) / 110) / (1 + Math.abs(vf) / 950);
  let yawRate = input.steer * 2.9 * st.yaw * speedFactor;
  if (input.handbrake) yawRate *= 1.75 * st.drift;
  car.ang += yawRate * dt * (vf < -2 ? -1 : 1);

  let gripRate = 9.5 * st.grip * weatherGrip * wearGrip;
  if (car.offroad) gripRate *= 0.42;
  if (input.handbrake) gripRate *= 0.22;
  vl -= vl * Math.min(1, gripRate * dt);

  car.slip = Math.atan2(vl, Math.abs(vf) + 1);
  const wasDrifting = car.drifting;
  car.drifting = Math.abs(vl) > 52 && Math.abs(vf) > 85;
  if (car.drifting) {
    car.driftCharge = Math.min(1, car.driftCharge + dt * Math.abs(vl) / 260);
    car.driftScore += Math.abs(vl) * dt * 0.055;
  } else if (wasDrifting && car.driftCharge > 0.32) {
    car.boostT = Math.max(car.boostT, (0.45 + car.driftCharge * 0.95) * st.boostPower);
    car.driftCharge = 0;
    events?.push({ type: 'driftboost', car });
  } else if (!car.drifting) {
    car.driftCharge = Math.max(0, car.driftCharge - dt * 0.8);
  }

  car.boosting = car.boostT > 0;
  if (car.boostT > 0) car.boostT -= dt;
  const topSpeed = st.topSpeed * (car.boosting ? 1.2 : 1) * (car.offroad ? 0.42 : 1);
  if (input.throttle > 0) {
    const launch = car.wheelspinT > 0 ? 0.35 : 1;
    vf += st.accel * input.throttle * launch * Math.max(0, 1 - vf / Math.max(60, topSpeed)) * dt * 3.2;
    if (car.boosting) vf += 300 * st.boostPower * dt;
  } else if (input.throttle < 0) {
    if (vf > 4) vf -= 430 * st.brake * dt;
    else vf = Math.max(-95, vf + input.throttle * 150 * dt);
  }
  if (car.wheelspinT > 0) car.wheelspinT -= dt;
  vf -= vf * 0.22 * dt;
  if (car.offroad) vf -= vf * 1.5 * dt;
  if (input.handbrake && vf > 0) vf -= vf * 0.55 * dt;

  const nfx = Math.cos(car.ang), nfy = Math.sin(car.ang);
  const nrx = -nfy, nry = nfx;
  car.vx = nfx * vf + nrx * vl;
  car.vy = nfy * vf + nry * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.vf = vf;
  car.speed = Math.hypot(car.vx, car.vy);

  const after = nearestFrame(track, car.x, car.y, car.idx);
  car.idx = after.idx;
  car.lat = after.lat;
  const limit = barrierLimit(track, car.sFrac, car.lat);
  car.scraping = false;
  if (Math.abs(car.lat) > limit) {
    const over = Math.abs(car.lat) - limit;
    const sign = Math.sign(car.lat);
    car.x -= after.frame.nx * sign * over;
    car.y -= after.frame.ny * sign * over;
    const latVel = car.vx * after.frame.nx + car.vy * after.frame.ny;
    if (latVel * sign > 0) {
      car.vx -= after.frame.nx * latVel;
      car.vy -= after.frame.ny * latVel;
    }
    car.vx *= 0.88; car.vy *= 0.88;
    car.scraping = true;
    car.lat = sign * limit;
    events?.push({ type: 'scrape', car });
  }

  if (car.padCd > 0) car.padCd -= dt;
  else {
    for (const pad of track.pads) {
      let dS = Math.abs(car.s - pad.s);
      if (dS > track.length / 2) dS = track.length - dS;
      if (dS < 46 && Math.abs(car.lat - pad.lat) < 42) {
        car.boostT = Math.max(car.boostT, 0.9 * st.boostPower);
        car.padCd = 2.6;
        events?.push({ type: 'pad', car, pad });
        break;
      }
    }
  }

  car.inPit = inPitZone(track, car.sFrac, car.lat);
  if (car.inPit && Math.abs(vf) < 155) {
    car.pitT += dt;
    if (car.pitT >= 1.6 && car.wear > 0.02) {
      car.wear = 0;
      car.pitT = 0;
      events?.push({ type: 'pitdone', car });
    }
  } else {
    car.pitT = Math.max(0, car.pitT - dt * 2);
  }

  const wearGain = (0.0105 + (car.drifting ? 0.032 : 0) + (car.offroad ? 0.008 : 0) + (car.scraping ? 0.01 : 0)) * st.wearRate;
  car.wear = Math.min(1, car.wear + wearGain * dt * Math.min(1, Math.abs(vf) / 160));
}

export function collideCars(a, b, events) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = 30;
  if (dist === 0 || dist >= minDist) return;
  const push = (minDist - dist) / 2;
  const nx = dx / dist, ny = dy / dist;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.42;
    a.vx -= nx * impulse; a.vy -= ny * impulse;
    b.vx += nx * impulse; b.vy += ny * impulse;
    events?.push({ type: 'bump', car: a, other: b });
  }
}

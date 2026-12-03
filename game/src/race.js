// Race control: start lights with launch control, laps and sectors,
// live positions and gaps, best-lap ghost recording, results and
// championship points. DOM-free so whole races can run headless.

import { pointAt, medalFor } from './tracks.js';
import { tunedStats } from './cars.js';
import { makeCarState, stepCar, collideCars } from './physics.js';
import { aiInput, makeAiBrain, DIFFICULTIES, mulberry32 } from './ai.js';

export const POINTS_TABLE = [10, 6, 4, 3, 2, 1];
export const RIVAL_NAMES = ['Mika', 'Reno', 'Sinta', 'Dario', 'Yuna'];

export function createRace({ track, playerCar, playerPaint, tune, difficultyId, laps = 3, seed = 7, rivalCars }) {
  const difficulty = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.pro;
  const rng = mulberry32(seed * 7919 + 13);
  const entries = [];
  const grid = [
    { carDef: playerCar, isPlayer: true, name: 'YOU', paint: playerPaint, tune },
    ...rivalCars.map((carDef, i) => ({
      carDef, isPlayer: false, name: RIVAL_NAMES[i % RIVAL_NAMES.length],
      paint: carDef.paints[Math.floor(rng() * carDef.paints.length)],
      tune: { compound: rng() < 0.5 ? 'soft' : 'hard', gearing: rng() < 0.5 ? 'short' : 'long' },
    })),
  ];
  grid.forEach((g, i) => {
    const row = Math.floor(i / 2);
    const sBack = -34 - row * 52;
    const lat = i % 2 === 0 ? -27 : 27;
    const pos = pointAt(track, sBack, lat);
    const car = makeCarState(pos.x, pos.y, pos.ang, tunedStats(g.carDef, g.tune));
    car.idx = pos.idx;
    car.s = sBack;
    car.sUnwrapped = sBack;
    entries.push({
      ...g, car, brain: makeAiBrain(seed * 131 + i * 17 + 5),
      lap: 0, lapStart: 0, sector: 0, sectorStart: 0, maxSector: 0,
      lapTimes: [], sectorTimes: [[], [], []], bestLap: Infinity,
      finishTime: null, position: i + 1, gapText: '', rev: 0, revTarget: 0.62 + rng() * 0.26,
      ghostSamples: [], ghostT: 0, wrongWay: false,
    });
  });
  return {
    track, entries, difficulty, laps, seed,
    phase: 'countdown', countT: 3.4, lights: 0, raceTime: 0,
    events: [], banner: '', bannerT: 0, finishGrace: 0,
    playerBestSectors: [Infinity, Infinity, Infinity],
    lastSectorDelta: null, launchResult: '',
  };
}

function setBanner(race, text, dur = 2.2) {
  race.banner = text;
  race.bannerT = dur;
}

export function updateRace(race, dt, playerInput) {
  race.events.length = 0;
  if (race.bannerT > 0) race.bannerT -= dt;

  if (race.phase === 'countdown') {
    race.countT -= dt;
    race.lights = race.countT > 2.4 ? 1 : race.countT > 1.6 ? 2 : race.countT > 0.8 ? 3 : 4;
    for (const entry of race.entries) {
      if (entry.isPlayer) {
        entry.rev += ((playerInput.throttle > 0 ? 1 : 0.12) - entry.rev) * Math.min(1, dt * 5);
      } else {
        entry.rev += (entry.revTarget - entry.rev) * Math.min(1, dt * 4);
      }
    }
    if (race.countT <= 0) {
      race.phase = 'racing';
      race.lights = 0;
      for (const entry of race.entries) {
        if (entry.rev >= 0.55 && entry.rev <= 0.86) {
          entry.car.boostT = 0.75;
          if (entry.isPlayer) race.launchResult = 'PERFECT START!';
        } else if (entry.rev > 0.94) {
          entry.car.wheelspinT = 0.9;
          if (entry.isPlayer) race.launchResult = 'WHEELSPIN!';
        } else if (entry.isPlayer) race.launchResult = 'GO!';
      }
      setBanner(race, race.launchResult || 'GO!', 1.6);
      race.events.push({ type: 'go' });
    }
    return;
  }

  if (race.phase === 'finished') return;
  race.raceTime += dt;

  for (const entry of race.entries) {
    if (entry.finishTime !== null) {
      stepCar(entry.car, { throttle: 0.2, steer: 0, handbrake: false }, dt, race.track, race.events);
      continue;
    }
    const input = entry.isPlayer ? playerInput : aiInput(entry.car, entry, race, dt);
    stepCar(entry.car, input, dt, race.track, race.events);
  }
  for (let i = 0; i < race.entries.length; i++) {
    for (let j = i + 1; j < race.entries.length; j++) {
      collideCars(race.entries[i].car, race.entries[j].car, race.events);
    }
  }

  const len = race.track.length;
  for (const entry of race.entries) {
    const car = entry.car;
    const progressInLap = ((car.sUnwrapped % len) + len) % len;
    const sector = Math.min(2, Math.floor(progressInLap / (len / 3)));
    if (sector !== entry.sector) {
      const sectorTime = race.raceTime - entry.sectorStart;
      if (entry.lap >= 1 || car.sUnwrapped > 0) {
        entry.sectorTimes[entry.sector].push(sectorTime);
        if (entry.isPlayer && entry.lap >= 1) {
          race.lastSectorDelta = sectorTime - race.playerBestSectors[entry.sector];
          if (sectorTime < race.playerBestSectors[entry.sector]) race.playerBestSectors[entry.sector] = sectorTime;
        }
      }
      entry.sector = sector;
      entry.sectorStart = race.raceTime;
      if (sector > entry.maxSector) entry.maxSector = sector;
    }
    if (car.sUnwrapped >= (entry.lap + 1) * len && entry.maxSector >= 2) {
      entry.lap += 1;
      entry.maxSector = 0;
      const lapTime = race.raceTime - entry.lapStart;
      if (entry.lap >= 1 && lapTime > 5) {
        entry.lapTimes.push(lapTime);
        if (lapTime < entry.bestLap) {
          entry.bestLap = lapTime;
          if (entry.isPlayer) entry.bestGhost = entry.ghostSamples.slice();
        }
      }
      entry.lapStart = race.raceTime;
      entry.ghostSamples = [];
      entry.ghostT = 0;
      if (entry.isPlayer) {
        if (entry.lap === race.laps - 1) setBanner(race, 'FINAL LAP', 2.4);
        else if (entry.lap < race.laps) setBanner(race, `LAP ${entry.lap + 1}`, 1.6);
      }
      if (entry.lap >= race.laps) {
        entry.finishTime = race.raceTime;
        entry.car.finished = true;
        if (entry.isPlayer) setBanner(race, 'FINISH!', 3);
      }
    }
    const frame = race.track.frames[car.idx];
    const forward = car.vx * frame.tx + car.vy * frame.ty;
    entry.wrongWay = forward < -28 && car.speed > 40;

    if (entry.isPlayer && entry.finishTime === null) {
      entry.ghostT += dt;
      if (entry.ghostT >= 0.1) {
        entry.ghostT = 0;
        entry.ghostSamples.push({ t: race.raceTime - entry.lapStart, x: car.x, y: car.y, ang: car.ang });
      }
    }
  }

  const sorted = [...race.entries].sort((a, b) => {
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.finishTime !== null) return -1;
    if (b.finishTime !== null) return 1;
    return b.car.sUnwrapped - a.car.sUnwrapped;
  });
  sorted.forEach((entry, i) => {
    entry.position = i + 1;
    if (i === 0) entry.gapText = 'Leader';
    else if (entry.finishTime !== null && sorted[0].finishTime !== null) entry.gapText = `+${(entry.finishTime - sorted[0].finishTime).toFixed(1)}s`;
    else {
      const meters = sorted[0].car.sUnwrapped - entry.car.sUnwrapped;
      entry.gapText = `+${(meters / Math.max(46, entry.car.speed)).toFixed(1)}s`;
    }
  });

  const player = race.entries.find((e) => e.isPlayer);
  const allDone = race.entries.every((e) => e.finishTime !== null);
  if (player.finishTime !== null) race.finishGrace += dt;
  if (allDone || race.finishGrace > 14) {
    race.phase = 'finished';
    for (const entry of race.entries) {
      if (entry.finishTime === null) entry.finishTime = race.raceTime + (race.laps * len - entry.car.sUnwrapped) / 120;
    }
    const finalOrder = [...race.entries].sort((a, b) => a.finishTime - b.finishTime);
    finalOrder.forEach((entry, i) => { entry.position = i + 1; entry.points = POINTS_TABLE[i] ?? 0; });
  }
}

export function playerEntry(race) {
  return race.entries.find((e) => e.isPlayer);
}

export function ghostPose(ghost, lapElapsed) {
  if (!ghost || ghost.length < 2) return null;
  let lo = 0, hi = ghost.length - 1;
  if (lapElapsed <= ghost[0].t) return ghost[0];
  if (lapElapsed >= ghost[hi].t) return ghost[hi];
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (ghost[mid].t <= lapElapsed) lo = mid; else hi = mid;
  }
  const a = ghost[lo], b = ghost[hi];
  const t = (lapElapsed - a.t) / Math.max(0.001, b.t - a.t);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: a.ang };
}

export function raceMedal(race) {
  const player = playerEntry(race);
  return medalFor(race.track, player.bestLap);
}

export function formatTime(seconds) {
  if (!isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

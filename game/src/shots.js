// Deterministic screenshot scenes (?shot=cover|start|drift|finish&seed=7).
// Each scene stages a real race with the AI driving, then freezes it at the
// moment that shows the game best: a boost-pad pack battle on the ice ring,
// the start lights, a full drift with worn tyres, and the results table.

import { createRace, updateRace, playerEntry, raceMedal } from './race.js';
import { aiInput } from './ai.js';
import { CARS } from './cars.js';
import { spawnDriftSmoke, spawnBoostFlame, spawnConfetti } from './particles.js';

function rivalSet(playerIdx) {
  const others = CARS.filter((_, i) => i !== playerIdx);
  return [...others, CARS[playerIdx], others[0]];
}

function stageRace(state, trackId, carIdx, difficultyId) {
  const track = state.tracks.find((t) => t.id === trackId);
  const carDef = CARS[carIdx];
  state.sel.trackIdx = state.tracks.indexOf(track);
  state.sel.carIdx = carIdx;
  state.sel.difficulty = difficultyId;
  state.race = createRace({
    track, playerCar: carDef, playerPaint: carDef.paints[0],
    tune: state.tune, difficultyId, laps: 3, seed: 7,
    rivalCars: rivalSet(carIdx),
  });
  state.screen = 'race';
  return state.race;
}

function driveWithAi(state, seconds) {
  const race = state.race;
  const player = playerEntry(race);
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) {
    const input = race.phase === 'countdown' ? { throttle: 1, steer: 0, handbrake: false } : aiInput(player.car, player, race, 1 / 60);
    updateRace(race, 1 / 60, input);
    if (race.phase === 'finished') break;
  }
}

export function stageShot(state, kind) {
  if (kind === 'start') {
    const race = stageRace(state, 'neon', 0, 'pro');
    race.countT = 1.15;
    race.lights = 3;
    race.entries.forEach((entry, i) => { entry.rev = entry.isPlayer ? 0.72 : 0.58 + i * 0.05; });
    state.shotFrozen = true;
    return;
  }
  if (kind === 'drift') {
    const race = stageRace(state, 'canyon', 2, 'pro');
    driveWithAi(state, 21);
    const player = playerEntry(race);
    const car = player.car;
    const frame = race.track.frames[car.idx];
    car.ang = frame.ang + 0.58;
    car.vx = frame.tx * 235;
    car.vy = frame.ty * 235;
    car.drifting = true;
    car.driftCharge = 0.72;
    car.driftScore = 412;
    car.wear = 0.62;
    for (let i = 0; i < 26; i++) {
      car.x -= frame.tx * 7;
      car.y -= frame.ty * 7;
      spawnDriftSmoke(state.particles, car);
    }
    car.x += frame.tx * 182;
    car.y += frame.ty * 182;
    race.banner = 'DRIFT BOOST READY';
    race.bannerT = 3;
    state.shotFrozen = true;
    return;
  }
  if (kind === 'finish') {
    const race = stageRace(state, 'harbor', 3, 'pro');
    driveWithAi(state, 420);
    state.champ = { round: 2, points: {} };
    for (const entry of race.entries) state.champ.points[entry.name] = (entry.points ?? 0) + (entry.isPlayer ? 16 : 9);
    state.lastMedal = raceMedal(race) ?? 'silver';
    state.screen = 'results';
    const player = playerEntry(race);
    spawnConfetti(state.particles, player.car.x, player.car.y);
    state.shotFrozen = true;
    return;
  }
  const race = stageRace(state, 'aurora', 3, 'pro');
  driveWithAi(state, 34);
  const player = playerEntry(race);
  player.car.boostT = 0.85;
  player.car.boosting = true;
  player.car.wear = 0.34;
  player.car.driftScore = 268;
  for (let i = 0; i < 10; i++) spawnBoostFlame(state.particles, player.car);
  race.banner = 'BOOST PAD!';
  race.bannerT = 3;
  state.shotFrozen = true;
}

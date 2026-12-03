// Apex Drift GP Turbo — boot, screen state machine, race loop, saving.
// 5 tracks, 4 cars, boost pads, tyre wear with pit stops, lap medals,
// a garage with tyre/gear tunes, quick races and a 5-round championship.

import { TRACK_DEFS, buildTrack, medalFor } from './tracks.js';
import { CARS } from './cars.js';
import { createRace, updateRace, playerEntry } from './race.js';
import { makeParticles, updateParticles, drawParticles, spawnDriftSmoke, spawnSpray, spawnSparks, spawnBoostFlame, spawnConfetti } from './particles.js';
import { GameAudio } from './audio.js';
import { makeInput } from './input.js';
import { drawRace, drawMenu, drawTouchButtons } from './render.js';
import { stageShot } from './shots.js';

const SAVE_KEY = 'apex-drift-gp-turbo-v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fresh save below */ }
  return { bestLaps: {}, medals: {}, ghosts: {}, tune: { compound: 'soft', gearing: 'short' }, paintIdx: 0 };
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sr = document.getElementById('sr');
const input = makeInput(canvas);
const audio = new GameAudio();
const save = loadSave();

const state = {
  screen: 'title',
  tracks: TRACK_DEFS.map(buildTrack),
  sel: { trackIdx: 0, carIdx: 0, paintIdx: save.paintIdx ?? 0, difficulty: 'pro', mode: 'quick' },
  tune: save.tune ?? { compound: 'soft', gearing: 'short' },
  save,
  race: null,
  particles: makeParticles(),
  input,
  time: 0,
  champ: null,
  showHowTo: false,
  sectorFlashT: 0,
  lastSectorDeltaSeen: null,
  lastMedal: null,
  shotFrozen: false,
  garageReturn: false,
  lastLights: 0,
  drawParticles,
};

function persist() {
  save.tune = state.tune;
  save.paintIdx = state.sel.paintIdx;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage full: play on */ }
}

function rivalSet(playerIdx) {
  const others = CARS.filter((_, i) => i !== playerIdx);
  return [...others, CARS[playerIdx], others[0]];
}

function startRace() {
  audio.ensure();
  const track = state.tracks[state.sel.trackIdx];
  const carDef = CARS[state.sel.carIdx];
  state.race = createRace({
    track,
    playerCar: carDef,
    playerPaint: carDef.paints[state.sel.paintIdx % carDef.paints.length],
    tune: state.tune,
    difficultyId: state.sel.difficulty,
    laps: 3,
    seed: (Date.now() % 90000) + 11,
    rivalCars: rivalSet(state.sel.carIdx),
  });
  state.particles = makeParticles();
  state.lastMedal = null;
  state.lastLights = 0;
  state.screen = 'race';
  sr.textContent = `Race starting on ${track.name}. Hold gas and keep the revs in the green.`;
}

function finishRace() {
  const race = state.race;
  const player = playerEntry(race);
  const trackId = race.track.id;
  const prevBest = save.bestLaps[trackId] ?? Infinity;
  if (player.bestLap < prevBest) {
    save.bestLaps[trackId] = player.bestLap;
    if (player.bestGhost) save.ghosts[trackId] = player.bestGhost;
  }
  const medal = medalFor(race.track, player.bestLap);
  state.lastMedal = medal;
  const order = { gold: 3, silver: 2, bronze: 1 };
  if (medal && (order[medal] > (order[save.medals[trackId]] ?? 0))) save.medals[trackId] = medal;
  if (state.champ) {
    for (const entry of race.entries) {
      state.champ.points[entry.name] = (state.champ.points[entry.name] ?? 0) + (entry.points ?? 0);
    }
    state.champ.round += 1;
  }
  persist();
  audio.jingle(player.position === 1);
  spawnConfetti(state.particles, player.car.x, player.car.y);
  state.screen = 'results';
  sr.textContent = `Finished ${player.position}. Best lap ${player.bestLap.toFixed(1)} seconds.${medal ? ` ${medal} medal earned.` : ''}`;
}

function handleAction(id) {
  audio.ensure();
  if (id === 'quick') { state.sel.mode = 'quick'; state.champ = null; state.screen = 'tracks'; }
  else if (id === 'champ') { state.sel.mode = 'champ'; state.champ = { round: 0, points: {} }; state.sel.trackIdx = 0; state.screen = 'cars'; }
  else if (id === 'garage') state.screen = 'garage';
  else if (id === 'howto') state.showHowTo = !state.showHowTo;
  else if (id === 'back') state.screen = state.screen === 'cars' && state.garageReturn ? 'garage' : state.screen === 'cars' ? 'tracks' : 'title';
  else if (id === 'toCars') { state.garageReturn = false; state.screen = 'cars'; }
  else if (id === 'toTracks') state.screen = 'tracks';
  else if (id === 'garageCar') { state.garageReturn = true; state.screen = 'cars'; }
  else if (id === 'start') startRace();
  else if (id === 'resume') state.screen = 'race';
  else if (id === 'restart') startRace();
  else if (id === 'quit') { state.champ = null; state.screen = 'title'; audio.stopEngine(); }
  else if (id === 'again') {
    if (state.champ) { state.champ = { round: 0, points: {} }; state.sel.trackIdx = 0; }
    startRace();
  } else if (id === 'nextRound') {
    state.sel.trackIdx = state.champ.round;
    startRace();
  } else if (id.startsWith('track:')) state.sel.trackIdx = Number(id.slice(6));
  else if (id.startsWith('car:')) state.sel.carIdx = Number(id.slice(4));
  else if (id.startsWith('paint:')) { state.sel.paintIdx = Number(id.slice(6)); persist(); }
  else if (id.startsWith('diff:')) state.sel.difficulty = id.slice(5);
  else if (id.startsWith('compound:')) { state.tune.compound = id.slice(9); persist(); }
  else if (id.startsWith('gearing:')) { state.tune.gearing = id.slice(8); persist(); }
}

function processEvents() {
  const race = state.race;
  for (const event of race.events) {
    if (event.type === 'pad' && event.car === playerEntry(race).car) { audio.padChime(); race.banner = 'BOOST PAD!'; race.bannerT = 1.2; }
    if (event.type === 'driftboost' && event.car === playerEntry(race).car) audio.driftBoost();
    if (event.type === 'pitdone') {
      if (event.car === playerEntry(race).car) { audio.pitDone(); race.banner = 'FRESH TYRES — GO!'; race.bannerT = 1.6; }
    }
    if (event.type === 'scrape' && event.car.speed > 70) spawnSparks(state.particles, event.car);
    if (event.type === 'bump') spawnSparks(state.particles, event.car);
    if (event.type === 'go') audio.countdown(true);
  }
  if (race.phase === 'countdown' && race.lights !== state.lastLights && race.lights > 0) {
    state.lastLights = race.lights;
    audio.countdown(false);
  }
}

function stepRace(dt) {
  const race = state.race;
  const playerInput = input.playerInput();
  const sub = 2;
  for (let i = 0; i < sub; i++) {
    updateRace(race, dt / sub, playerInput);
    processEvents();
  }
  const player = playerEntry(race);
  for (const entry of race.entries) {
    if (entry.car.drifting) spawnDriftSmoke(state.particles, entry.car);
    if (entry.car.boosting) spawnBoostFlame(state.particles, entry.car);
    if (race.track.weather.kind === 'rain' && entry.car.speed > 130) spawnSpray(state.particles, entry.car);
  }
  if (race.lastSectorDelta !== state.lastSectorDeltaSeen) {
    state.lastSectorDeltaSeen = race.lastSectorDelta;
    if (race.lastSectorDelta !== null) state.sectorFlashT = 2.2;
  }
  const rev01 = race.phase === 'countdown' ? player.rev : 0.22 + 0.78 * Math.min(1, Math.abs(player.car.vf) / 360);
  audio.setEngine(rev01, playerInput.throttle > 0 ? 1 : 0.4);
  audio.setTyre(player.car.drifting ? 0.85 : Math.min(0.3, Math.abs(player.car.slip) * 1.4));
  audio.setRain(race.track.weather.kind === 'rain' && race.phase === 'racing');
  if (race.phase === 'finished' && state.screen === 'race') finishRace();
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.sectorFlashT > 0) state.sectorFlashT -= dt;

  if (input.pressed('KeyM')) { input.keys.delete('KeyM'); audio.toggleMute(); }
  if (state.screen === 'race' && (input.pressed('KeyP') || input.pressed('Escape'))) {
    input.keys.delete('KeyP'); input.keys.delete('Escape');
    state.screen = 'pause';
  } else if (state.screen === 'pause' && (input.pressed('KeyP') || input.pressed('Escape'))) {
    input.keys.delete('KeyP'); input.keys.delete('Escape');
    state.screen = 'race';
  }
  if (state.screen === 'race' && input.pressed('KeyR')) { input.keys.delete('KeyR'); startRace(); }

  if (state.screen === 'race' && state.race && !state.shotFrozen) stepRace(dt);
  updateParticles(state.particles, dt);

  const clicks = input.consumeClicks();
  if (state.screen === 'race') {
    drawRace(ctx, state);
    drawTouchButtons(ctx, input);
  } else {
    const buttons = drawMenu(ctx, state);
    if (state.screen === 'pause' && state.race) { /* pause drawn over menu bg */ }
    for (const click of clicks) {
      const hit = buttons.find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
      if (hit) { handleAction(hit.id); break; }
    }
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(state, shot);

window.__adgp = {
  state,
  startRace,
  version: 'apex-drift-gp-turbo-r4',
};

requestAnimationFrame(frame);

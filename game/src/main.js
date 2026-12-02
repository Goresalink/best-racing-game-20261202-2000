// Senja Circuit — game loop and race states: title, countdown, race,
// finish. Also stages the deterministic screenshot scenes (?shot=
// start | play | end) so the shipped screenshots are real renders of
// this code with fixed cars, laps and speeds.

import { VIEW_W, VIEW_H, CARS, TOTAL_LAPS } from './config.js';
import { buildTrack, pointAtDistance, nearestOnTrack } from './track.js';
import { makeCar, updateCar, raceScore, speedKmh } from './physics.js';
import { makeDriver, driveAI } from './ai.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { render, buildDecor } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = Math.round(VIEW_W * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW_H * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
}

const track = buildTrack();
const decor = buildDecor(track);
const input = makeInput();
input.attach();
const audio = makeAudio();

const state = {
  track,
  decor,
  cars: [],
  drivers: [],
  positions: [],
  phase: 'title',
  raceTime: 0,
  countdownStep: 0,
  countdownT: 0,
  paused: false,
  finishedCount: 0,
  message: '',
};

function resetRace() {
  state.cars = CARS.map((def, i) => makeCar(def, track, i));
  state.drivers = state.cars.map((car, i) => (car.def.player ? null : makeDriver(i - 1)));
  state.positions = [...state.cars];
  state.raceTime = 0;
  state.finishedCount = 0;
  state.countdownStep = 0;
  state.countdownT = 0;
  state.phase = 'countdown';
  state.message = '';
  audio.ensure();
  audio.countdown(0);
}

function sortPositions() {
  state.positions = [...state.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return raceScore(b) - raceScore(a);
  });
}

function finishCar(car) {
  car.finished = true;
  car.finishTime = state.raceTime;
  state.finishedCount++;
  if (car.def.player) {
    audio.jingle();
    state.message = 'Finished!';
  }
  if (state.finishedCount === state.cars.length) {
    state.phase = 'finish';
  }
}

// Marshal reset: a rival that makes no progress for 4 seconds (beached
// on a wall after a shunt) is put back on the racing line at its
// current race distance, pointing along the track. The player never
// gets this: their recovery is their own steering.
function marshalReset(car) {
  const p = pointAtDistance(track, Math.max(0, car.progress.distance), 0);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.velX = 0;
  car.velY = 0;
  car.skid = [];
  const near = nearestOnTrack(track, car.x, car.y);
  car.progress.lastIndex = near.index;
  car.progress.onTrack = true;
  car.offTrack = false;
}

function update(dt) {
  if (state.phase === 'title') {
    if (input.wasPressed('enter')) resetRace();
    return;
  }
  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const step = Math.floor(state.countdownT / 0.8);
    if (step !== state.countdownStep && step <= 3) {
      state.countdownStep = step;
      if (step < 3) audio.countdown(step);
      else audio.countdown(3);
    }
    if (state.countdownT >= 3.2) {
      state.phase = 'race';
      for (const car of state.cars) car.lapStart = 0;
    }
    return;
  }
  if (state.phase === 'finish') {
    if (input.wasPressed('r')) resetRace();
    return;
  }
  if (state.paused) return;

  state.raceTime += dt;
  const player = state.cars[0];
  for (let i = 0; i < state.cars.length; i++) {
    const car = state.cars[i];
    if (car.finished) continue;
    const inputs = car.def.player ? input.drive() : driveAI(car, state.drivers[i], track, state.cars, dt);
    updateCar(car, track, inputs, dt, state.raceTime);
    if (!car.def.player) {
      if (car.progress.distance - (car.stallMark ?? car.progress.distance) < 30) {
        if (state.raceTime - (car.stallSince ?? state.raceTime) > 4) {
          marshalReset(car);
          car.stallSince = state.raceTime;
          car.stallMark = car.progress.distance;
        }
      } else {
        car.stallSince = state.raceTime;
        car.stallMark = car.progress.distance;
      }
    }
    if (car.lap > TOTAL_LAPS) finishCar(car);
  }
  sortPositions();
  audio.setEngine(Math.min(1, speedKmh(player) / 430), true);
  if (player.drifting && Math.random() < 0.3) audio.scrape();
  if (input.wasPressed('r')) resetRace();
  if (input.wasPressed('m')) audio.toggleMute();
  if (input.wasPressed('p')) state.paused = !state.paused;
}

// Deterministic screenshot scenes. Each one sets exact car states and
// HUD values, then renders one frame: the image is a real render of
// this game's code, reproducible on every load.
function stageShot(shot) {
  resetRace();
  state.phase = 'race';
  if (shot === 'start') {
    state.phase = 'countdown';
    state.countdownStep = 1;
    state.countdownT = 0.8;
    state.raceTime = 0;
    return;
  }
  if (shot === 'play') {
    // Mid-race: lap 2, cars spread through the twisty infield and the
    // hairpin, the player mid-corner with a drift angle and skid marks.
    const spots = [0.42, 0.44, 0.39, 0.46];
    state.cars.forEach((car, i) => {
      const p = pointAtDistance(track, track.length * spots[i], i % 2 === 0 ? -14 : 18);
      car.x = p.x;
      car.y = p.y;
      car.angle = p.angle + (i === 0 ? 0.35 : 0.05);
      const speed = i === 0 ? 300 : 250 + i * 18;
      car.velX = Math.cos(car.angle) * speed;
      car.velY = Math.sin(car.angle) * speed;
      car.progress.distance = track.length * (1 + spots[i]);
      car.progress.lastIndex = Math.floor(spots[i] * track.samples.length);
      car.lap = 2;
      car.lapStart = 0;
      car.bestLap = 61.4 + i * 1.7;
      if (i === 0) {
        car.drifting = true;
        for (let k = 0; k < 14; k++) {
          car.skid.push({ x: p.x - Math.cos(p.angle) * k * 9, y: p.y - Math.sin(p.angle) * k * 9, angle: p.angle + 0.3, life: 1 - k * 0.05 });
        }
      }
    });
    state.raceTime = 97.42;
    sortPositions();
    return;
  }
  if (shot === 'end') {
    // Finished race: results table with the player in P1.
    state.phase = 'finish';
    state.cars.forEach((car, i) => {
      car.finished = true;
      car.finishTime = 184.32 + i * 3.87;
      car.lap = TOTAL_LAPS + 1;
      car.bestLap = 59.82 + i * 1.4;
      const p = pointAtDistance(track, track.length * 0.02 - i * 60, i % 2 === 0 ? -16 : 16);
      car.x = p.x;
      car.y = p.y;
      car.angle = p.angle;
      car.velX = 0;
      car.velY = 0;
    });
    state.finishedCount = state.cars.length;
    state.raceTime = 184.32;
    sortPositions();
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
// Debug hook for play-testing: the live race state, read-only for tests.
window.__senja = state;
if (shot === 'start' || shot === 'play' || shot === 'end') {
  fitCanvas();
  stageShot(shot);
  render(ctx, state);
  statusEl.textContent = `Senja Circuit screenshot scene: ${shot}.`;
} else {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.paused) update(dt);
    render(ctx, state);
    statusEl.textContent = state.phase === 'race'
      ? `Lap ${Math.min(state.cars[0].lap, TOTAL_LAPS)} of ${TOTAL_LAPS}, ${speedKmh(state.cars[0])} km/h.`
      : 'Senja Circuit: a 3-lap top-down sunset race. Press Enter to race.';
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

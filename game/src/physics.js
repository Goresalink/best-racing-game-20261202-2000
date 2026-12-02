// Senja Circuit — car physics: acceleration, steering, drift and
// off-track drag. One update function drives the player car and the
// AI rivals alike; only the inputs differ.

import { PHYSICS, CAR_LENGTH, HALF_WIDTH } from './config.js';
import { advanceProgress, nearestOnTrack } from './track.js';

// A fresh car state, placed on the grid behind the start line.
export function makeCar(def, track, gridSlot) {
  const start = track.samples[0];
  const back = gridSlot * 62;
  const lateral = gridSlot % 2 === 0 ? -26 : 26;
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  const bx = Math.cos(start.angle);
  const by = Math.sin(start.angle);
  const x = start.x - bx * back + nx * lateral;
  const y = start.y - by * back + ny * lateral;
  // Seed race progress from the car's real spot on the track: the
  // nearest sample, with distance wrapped negative behind the line.
  // (Starting lastIndex at 0 would make the first update jump the
  // progress backwards by the samples behind the start line, and the
  // AI would then chase a target that never gets ahead of the car.)
  const near = nearestOnTrack(track, x, y);
  let distance = near.dist;
  if (distance > track.length / 2) distance -= track.length;
  return {
    def,
    x,
    y,
    angle: start.angle,
    speed: 0,
    velX: 0,
    velY: 0,
    progress: { lastIndex: near.index, distance, lateral, onTrack: true },
    lap: 1,
    finished: false,
    finishTime: null,
    bestLap: null,
    lapStart: 0,
    drifting: false,
    skid: [],
    offTrack: false,
    wrongWay: false,
    lastLapDistance: 0,
  };
}

// inputs: { throttle 0..1, brake 0..1, steer -1..1, handbrake bool }
export function updateCar(car, track, inputs, dt, raceTime) {
  const P = PHYSICS;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.velX * forwardX + car.velY * forwardY;

  // Throttle, brake and reverse.
  if (inputs.throttle > 0) {
    const accel = P.accel * inputs.throttle * (car.offTrack ? P.offTrackDrag : 1);
    car.velX += forwardX * accel * dt;
    car.velY += forwardY * accel * dt;
  }
  if (inputs.brake > 0) {
    if (forwardSpeed > 5) {
      car.velX -= forwardX * P.brake * inputs.brake * dt;
      car.velY -= forwardY * P.brake * inputs.brake * dt;
    } else {
      car.velX -= forwardX * P.reverseAccel * inputs.brake * dt;
      car.velY -= forwardY * P.reverseAccel * inputs.brake * dt;
    }
  }

  // Steering: stronger at speed, weaker when crawling. At very high
  // speed the steering softens so the car does not spin from a small
  // input. Steering only flips for a clear reverse: near zero speed
  // the forward component flickers, and flipping on it spins the car.
  const speedAbs = Math.hypot(car.velX, car.velY);
  const steerAuthority = speedAbs < 0.5 ? 0 : Math.min(1, 0.35 + speedAbs / 100);
  const highSpeedCalm = 1 / (1 + speedAbs / 500);
  const reversing = forwardSpeed < -30;
  const steerRate = P.steer * steerAuthority * highSpeedCalm * (reversing ? -1 : 1);
  car.angle += inputs.steer * steerRate * dt;

  // Grip: pull velocity toward the car's heading. Handbrake (or a hard
  // steer at speed) lowers grip and the car drifts, leaving skid marks.
  const wantDrift = inputs.handbrake || (Math.abs(inputs.steer) > 0.85 && Math.abs(forwardSpeed) > 260);
  car.drifting = wantDrift && Math.abs(forwardSpeed) > 120;
  const grip = car.drifting ? P.driftGrip : P.grip;
  const rightX = -forwardY;
  const rightY = forwardX;
  const lateralSpeed = car.velX * rightX + car.velY * rightY;
  const gripStep = 1 - Math.exp(-grip * dt);
  car.velX -= rightX * lateralSpeed * gripStep;
  car.velY -= rightY * lateralSpeed * gripStep;

  // Rolling drag and the speed cap. Off-track grass drags more, but
  // the car can still rejoin at a crawl instead of getting stuck.
  const drag = Math.exp(-(0.35 + (car.offTrack ? 1.1 : 0)) * dt);
  car.velX *= drag;
  car.velY *= drag;
  const speed = Math.hypot(car.velX, car.velY);
  const cap = forwardSpeed < 0 ? P.maxReverse : P.maxSpeed;
  if (speed > cap) {
    car.velX *= cap / speed;
    car.velY *= cap / speed;
  }

  car.x += car.velX * dt;
  car.y += car.velY * dt;

  // Track edges: a soft wall pushes the car back with a speed loss.
  const near = nearestOnTrack(track, car.x, car.y);
  const limit = HALF_WIDTH + CAR_LENGTH * 0.3;
  if (near.gap > limit) {
    // Push back toward the centreline and kill outward velocity.
    const cx = track.samples[near.index].x;
    const cy = track.samples[near.index].y;
    const dx = car.x - cx;
    const dy = car.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    car.x = cx + (dx / len) * limit;
    car.y = cy + (dy / len) * limit;
    const outward = (car.velX * dx + car.velY * dy) / len;
    if (outward > 0) {
      car.velX -= (dx / len) * outward * (1 + P.wallBounce);
      car.velY -= (dy / len) * outward * (1 + P.wallBounce);
    }
  }

  // Skid marks while drifting.
  if (car.drifting) {
    car.skid.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
    if (car.skid.length > 60) car.skid.shift();
  }
  for (const mark of car.skid) mark.life -= dt * 0.25;
  car.skid = car.skid.filter((m) => m.life > 0);

  // Lap and track state.
  const lapsDone = advanceProgress(track, car.progress, car.x, car.y);
  car.offTrack = !car.progress.onTrack;
  // Wrong way only in lap 1, once the car has reversed well past the
  // grid (cars start up to 186 px behind the line, so -220 is clear).
  car.wrongWay = car.lap === 1 && car.progress.distance < -220;
  const newLap = lapsDone + 1;
  if (newLap > car.lap && !car.finished) {
    const lapTime = raceTime - car.lapStart;
    if (car.lapStart > 0 && (car.bestLap === null || lapTime < car.bestLap)) car.bestLap = lapTime;
    car.lapStart = raceTime;
    car.lap = newLap;
  }
  return car;
}

// Race position of a car: total progress along the track, laps first.
export function raceScore(car) {
  return car.progress.distance;
}

// Speed in km/h for the HUD (world pixels map to ~0.9 km/h each).
export function speedKmh(car) {
  return Math.round(Math.hypot(car.velX, car.velY) * 0.9);
}

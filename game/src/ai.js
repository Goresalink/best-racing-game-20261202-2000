// Senja Circuit — rival drivers. Each AI follows the racing line with
// its own skill and aggression, brakes for corners, and nudges around
// a slower car ahead instead of ramming it.

import { curvatureAhead, pointAtDistance } from './track.js';
import { PHYSICS } from './config.js';

// Per-driver character: top speed, cornering bravery, racing-line offset.
const DRIVERS = [
  { topSpeed: 0.92, brakeEarly: 1.0, line: -14, wobble: 0.10 },
  { topSpeed: 0.88, brakeEarly: 1.15, line: 16, wobble: 0.16 },
  { topSpeed: 0.93, brakeEarly: 1.1, line: 0, wobble: 0.07 },
];

export function makeDriver(slot) {
  const d = DRIVERS[slot % DRIVERS.length];
  return { ...d, slot, targetSpeed: PHYSICS.maxSpeed * d.topSpeed, timer: slot * 1.7, stuckT: 0, reverseT: 0 };
}

// Inputs for one AI car this frame. `others` are the cars to avoid.
export function driveAI(car, driver, track, others, dt) {
  driver.timer += dt;
  const speed = Math.hypot(car.velX, car.velY);
  // Stuck against a wall: after 2.5 s of crawling, reverse out for
  // a short burst, steering the other way, then drive on.
  if (speed < 15) driver.stuckT += dt;
  else driver.stuckT = 0;
  if (driver.stuckT > 2.5 && driver.reverseT <= 0) {
    driver.reverseT = 0.9;
    driver.stuckT = 0;
  }
  if (driver.reverseT > 0) {
    driver.reverseT -= dt;
    return { throttle: 0, brake: 1, steer: 0.5, handbrake: false };
  }
  const dist = Math.max(0, car.progress.distance);
  // Look ahead further the faster the car goes, so it does not chase
  // a point that is already underneath it and spin.
  const look = 60 + speed * 0.45;
  const wobble = Math.sin(driver.timer * 0.9 + driver.slot * 2.1) * 6 * driver.wobble * 10;
  // Off the track, aim at a point on the centreline ahead of the car
  // so it rejoins at a shallow angle, already pointing along the
  // track, instead of charging straight at the line and out the
  // other side.
  const targetPoint = car.offTrack
    ? pointAtDistance(track, dist + 120, 0)
    : pointAtDistance(track, dist + look, driver.line);

  // Steer toward the target point, with a little wobble so rivals do
  // not drive in a perfect identical line.
  const tx = targetPoint.x + Math.cos(targetPoint.angle + Math.PI / 2) * wobble - car.x;
  const ty = targetPoint.y + Math.sin(targetPoint.angle + Math.PI / 2) * wobble - car.y;
  const targetAngle = Math.atan2(ty, tx);
  let steer = targetAngle - car.angle;
  if (steer > Math.PI) steer -= 2 * Math.PI;
  if (steer < -Math.PI) steer += 2 * Math.PI;
  steer = Math.max(-1, Math.min(1, steer * 2.0));

  // Brake for the corner ahead: the sharper the turn, the slower.
  // Look further ahead than the steering target so braking starts early.
  const curve = curvatureAhead(track, dist, 380 * driver.brakeEarly);
  const cornerSpeed = PHYSICS.maxSpeed * Math.max(0.32, 1 - curve * 10);
  let target = Math.min(driver.targetSpeed, cornerSpeed);

  // Lift off when a car is directly ahead and slower — only while
  // on the track, so a bunched field at a corner does not shove
  // rivals into the wall.
  for (const other of others) {
    if (other === car || car.offTrack) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const forward = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = Math.abs(dx * -Math.sin(car.angle) + dy * Math.cos(car.angle));
    if (forward > 0 && forward < 70 && side < 34) {
      target = Math.min(target, Math.hypot(other.velX, other.velY) * 0.92);
      // Swerve gently to the side with more room.
      steer += other.progress.lateral > 0 ? -0.35 : 0.35;
      steer = Math.max(-1, Math.min(1, steer));
    }
  }

  const throttle = speed < target ? 1 : 0;
  const brake = speed > target + 25 ? 1 : 0;
  return { throttle, brake, steer, handbrake: false };
}

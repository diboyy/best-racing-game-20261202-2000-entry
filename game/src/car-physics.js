// Car physics: one arcade model for the player and the AI alike.
// A car has a heading and a speed along it, plus a sideways slide velocity
// that only drift builds up. Steering, throttle, braking, the dirt slowing
// the car off the asphalt, and the bump when two cars touch all live here.

import { CONFIG } from './config.js';
import { nearestOnTrack, TRACK } from './track.js';

// A car starts on the grid, just behind the start/finish line.
export function createCar(spec) {
  const dist = TRACK.length + spec.gridOffset;
  const p = TRACK.points[Math.floor(dist / TRACK.step) % TRACK.points.length];
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  return {
    ...spec,
    x: p.x + nx * spec.lateral,
    y: p.y + ny * spec.lateral,
    angle: p.angle,
    speed: 0,
    slide: 0, // sideways velocity, px/s; drift only
    drifting: false,
    offTrack: false,
    // Laps completed. -1 until the car crosses the line for the first time
    // (from the grid), so the grid offset counts as negative progress and
    // the first crossing starts lap 1 instead of completing one.
    lap: -1,
    dist,
    lastIndex: Math.floor(dist / TRACK.step) % TRACK.points.length,
    progress: 0, // lap * length + dist along the loop
    lapStartTime: 0,
    lapTimes: [],
    totalTime: 0,
    finished: false,
    finishTime: null,
    position: 3,
    bumped: 0, // cooldown timer after a collision flash
    progress: spec.gridOffset, // metres behind the line until the first update
  };
}

// Input shape: { throttle: 0..1, brake: 0..1, steer: -1..1 }.
export function updateCar(car, input, dt, raceTime) {
  const phys = CONFIG.physics;
  const on = nearestOnTrack(car.x, car.y, car.lastIndex);
  car.lastIndex = on.index;
  car.dist = on.index * TRACK.step;
  car.offTrack = !on.onTrack;

  // Lap counting: the centreline index wraps from the end of the loop back
  // to the start as the car crosses the line. The first crossing (from the
  // grid) only starts lap 1; later crossings complete a lap each.
  const count = TRACK.points.length;
  const prevIndex = car.prevIndex ?? car.lastIndex;
  if (prevIndex > count * 0.9 && on.index < count * 0.1 && car.speed > 0) {
    car.lap += 1;
    if (car.lap === 0) {
      car.lapStartTime = raceTime;
    } else {
      const lapTime = raceTime - car.lapStartTime;
      car.lapTimes.push(lapTime);
      car.lapStartTime = raceTime;
      if (car.lap >= CONFIG.laps && !car.finished) {
        car.finished = true;
        car.finishTime = raceTime;
      }
    }
  }
  car.prevIndex = on.index;
  car.progress = car.lap * TRACK.length + car.dist;

  const maxSpeed =
    phys.maxSpeed *
    car.maxSpeedFactor *
    (car.offTrack ? phys.offTrackMaxSpeedFactor : 1);
  const accel =
    phys.accel * (car.offTrack ? phys.offTrackAccelFactor : 1);

  // Throttle fades out as the car nears its top speed; braking is stronger.
  if (input.throttle > 0) {
    const headroom = Math.max(0, 1 - car.speed / maxSpeed);
    car.speed += accel * headroom * input.throttle * dt;
  }
  if (input.brake > 0) {
    car.speed -= phys.brake * input.brake * dt;
    if (car.speed < -phys.maxReverseSpeed) car.speed = -phys.maxReverseSpeed;
  }
  if (input.throttle <= 0 && input.brake <= 0) {
    // Rolling drag, plus a little extra when crawling.
    car.speed -= car.speed * 0.35 * dt;
    if (Math.abs(car.speed) < 4) car.speed = 0;
  }
  if (car.speed > maxSpeed) car.speed -= (car.speed - maxSpeed) * 2.5 * dt;

  // Steering bites less at very low speed and less again at the very top.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 170);
  const topFactor = Math.max(0.55, 1 - Math.abs(car.speed) / (phys.maxSpeed * 2.4));
  const turn = phys.steerRate * speedFactor * topFactor * input.steer;
  car.angle += turn * dt * Math.sign(car.speed || 1);
  // Keep the heading wrapped so it never drifts over many laps.
  while (car.angle > Math.PI) car.angle -= Math.PI * 2;
  while (car.angle < -Math.PI) car.angle += Math.PI * 2;

  // Drift: hard steering at speed slides the tail out, scrubs speed and
  // leaves marks. The slide decays back to grip when the wheel straightens.
  const wantDrift = Math.abs(input.steer) > 0.72 && Math.abs(car.speed) > phys.driftSpeed;
  car.drifting = wantDrift;
  if (wantDrift) {
    car.slide += input.steer * 260 * dt;
    car.speed -= car.speed * phys.driftScrub * 0.35 * dt;
  }
  car.slide -= car.slide * 2.2 * dt;
  if (Math.abs(car.slide) < 1) car.slide = 0;

  // Move along the heading, plus the sideways slide.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  car.x += (fx * car.speed - fy * car.slide) * dt;
  car.y += (fy * car.speed + fx * car.slide) * dt;

  // Keep the car inside the world; the canyon walls are the limit.
  car.x = Math.max(30, Math.min(CONFIG.worldWidth - 30, car.x));
  car.y = Math.max(30, Math.min(CONFIG.worldHeight - 30, car.y));
  if (car.bumped > 0) car.bumped -= dt;
}

// Two cars that overlap push apart and trade a little speed. Returns true
// when a fresh bump happened (for sparks and sound). The speed cost follows
// the closing speed, not the cars' own pace, so two cars running together
// do not lock into a slow crawl by bumping over and over.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const minD = 46;
  if (d >= minD || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const push = (minD - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Closing speed along the line between the cars.
  const rel = Math.abs(a.speed - b.speed);
  const fresh = rel > 60 && a.bumped <= 0 && b.bumped <= 0;
  const loss = Math.min(45, rel * 0.25);
  a.speed = Math.max(0, a.speed - loss);
  b.speed = Math.max(0, b.speed - loss);
  a.bumped = 0.6;
  b.bumped = 0.6;
  return fresh;
}

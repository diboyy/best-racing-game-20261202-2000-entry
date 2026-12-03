// AI opponents: each driver chases a point ahead on the centreline, brakes
// early when the road ahead bends hard, and holds its own line so the three
// cars play differently. A gentle rubber-band keeps the field close for a
// whole race without letting anyone run away with it.

import { CONFIG } from './config.js';
import { TRACK, pointAt, curvatureAhead } from './track.js';

// A driver is just its car plus a small wobble so no two lines are identical.
// The wobble is small on purpose: the grid lanes must stay distinct, or two
// cars launch door-to-door and spend the first straight bumping each other.
export function createAI(car, seed) {
  return {
    car,
    wobblePhase: seed * 1.7,
    wobbleAmp: 5 + seed * 3,
  };
}

// Same input shape the player's keyboard produces: throttle, brake, steer.
export function updateAI(driver, cars, raceTime) {
  const car = driver.car;
  const phys = CONFIG.physics;
  const speed = Math.abs(car.speed);

  // Look further ahead the faster the car goes.
  const lookahead = 90 + speed * 0.55;
  const target = pointAt(car.dist + lookahead);

  // The driver's own line: a slow weave around the centreline.
  const wobble = Math.sin(raceTime * 0.5 + driver.wobblePhase) * driver.wobbleAmp;
  let lateral = car.lateral + wobble;

  // Give a car directly ahead a wide berth: shift the whole racing line to
  // the clear side, not just a nudge of the wheel, so rivals never sit on
  // each other's bumpers through the corners or lock together at the start.
  let avoidSteer = 0;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (ahead > 0 && ahead < 170 && Math.abs(side) < 75) {
      lateral += side > 0 ? -30 : 30;
      avoidSteer += side > 0 ? -0.3 : 0.3;
    }
  }
  // Keep the line on the asphalt: the ribbon is 58 wide each side and a car
  // is ~17 wide, so a centre past 30 puts a wheel in the dirt.
  lateral = Math.max(-30, Math.min(30, lateral));
  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const tx = target.x + nx * lateral;
  const ty = target.y + ny * lateral;

  // Steer toward the target point, plus the avoidance nudge.
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  let steer = Math.max(-1, Math.min(1, diff * 2.4 + avoidSteer));

  // Brake early for corners: the sharper the bend ahead, the lower the
  // speed the driver aims for. This is what makes the hairpin a race.
  const bend = curvatureAhead(car.dist, 260);
  const cornerSpeed = phys.maxSpeed * car.maxSpeedFactor * (1 - Math.min(0.62, bend * 0.62));
  // Rubber-band: a car a long way behind the leader gets a nudge, a car far
  // ahead gets held back a touch, so the field never spreads out.
  const leader = Math.max(...cars.map((c) => c.progress));
  const gap = leader - car.progress;
  const band = gap > 500 ? 1.06 : gap < -500 ? 0.96 : 1.0;
  const targetSpeed = cornerSpeed * car.skill * band;

  const throttle = speed < targetSpeed ? 1 : 0;
  const brake = speed > targetSpeed + 25 ? 1 : 0;
  return { throttle, brake, steer };
}

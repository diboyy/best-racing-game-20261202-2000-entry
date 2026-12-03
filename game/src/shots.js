// Staged screenshot scenes (?shot=play|start|corner|finish). Each one puts
// the cars, the clock and the lap counter into a fixed, readable moment and
// freezes the simulation so the frame is identical on every run. These are
// real renders of the game code — the same world, cars and HUD the player
// sees — posed at a chosen instant.

import { CONFIG } from './config.js';
import { TRACK, pointAt, nearestOnTrack } from './track.js';

function placeCar(car, dist, lateral, speed) {
  const p = pointAt(dist);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.speed = speed;
  car.slide = 0;
  car.drifting = false;
  car.dist = ((dist % TRACK.length) + TRACK.length) % TRACK.length;
  car.lastIndex = Math.floor(car.dist / TRACK.step) % TRACK.points.length;
  car.prevIndex = car.lastIndex;
}

function setPositions(state, positions) {
  state.cars.forEach((car, i) => {
    car.position = positions[i];
  });
}

export function applyShot(state, query) {
  const shot = query.get('shot');
  if (!shot) return false;
  const [player, vex, nova] = state.cars;
  state.frozen = true;

  if (shot === 'start') {
    // The grid, lights on, engines about to go.
    state.phase = 'countdown';
    state.countdownT = 1.35;
    state.raceTime = 0;
    placeCar(player, TRACK.length - 210, 0, 0);
    placeCar(vex, TRACK.length - 55, -30, 0);
    placeCar(nova, TRACK.length - 135, 30, 0);
    setPositions(state, [3, 1, 2]);
  } else if (shot === 'corner') {
    // Mid-race, lap 2, the player drifting through the hairpin with VEX
    // just ahead and fresh skid marks behind.
    const tip = nearestOnTrack(380, 900, 0);
    const hairpinDist = tip.dist;
    state.phase = 'racing';
    state.raceTime = 63.5;
    player.lap = 1;
    player.lapTimes = [31.4];
    player.lapStartTime = 31.4;
    vex.lap = 1;
    vex.lapTimes = [31.1];
    nova.lap = 1;
    nova.lapTimes = [32.0];
    placeCar(player, hairpinDist + 30, -18, 385);
    player.angle += 0.28;
    player.slide = 190;
    player.drifting = true;
    placeCar(vex, hairpinDist + 190, 14, 360);
    placeCar(nova, hairpinDist - 260, -10, 410);
    setPositions(state, [2, 1, 3]);
    // Skid marks trailing into the corner.
    for (let i = 0; i < 14; i++) {
      const a = pointAt(hairpinDist - 40 - i * 16);
      const b = pointAt(hairpinDist - 24 - i * 16);
      state.skidMarks.push({ x1: a.x - 12, y1: a.y + 8, x2: b.x - 12, y2: b.y + 8, life: 0.85 });
      state.skidMarks.push({ x1: a.x + 12, y1: a.y - 8, x2: b.x + 12, y2: b.y - 8, life: 0.85 });
    }
    for (let i = 0; i < 10; i++) {
      state.particles.push({
        x: player.x - 40 - i * 8,
        y: player.y + 20 + (i % 3) * 8,
        vx: 0,
        vy: 0,
        size: 14 + i,
        life: 0.7,
        maxLife: 1,
        color: 'rgba(165,165,170,A)',
      });
    }
  } else if (shot === 'finish') {
    // The results screen: the player took the rally.
    state.phase = 'finished';
    state.raceTime = 95.42;
    player.lap = 3;
    player.lapTimes = [31.2, 31.8, 32.42];
    player.finishTime = 95.42;
    player.finished = true;
    vex.lap = 3;
    vex.lapTimes = [31.9, 32.4, 33.8];
    vex.finishTime = 98.1;
    vex.finished = true;
    nova.lap = 2;
    setPositions(state, [1, 2, 3]);
    placeCar(player, 60, 0, 0);
    placeCar(vex, 160, -26, 0);
    placeCar(nova, TRACK.length * 0.75, 26, 0);
  } else {
    // 'play' (the cover): lap 2, racing toward the checkered line with the
    // field spread along the straight and the hairpin bend behind — the
    // line ahead, the bend behind, all three cars apart and readable.
    state.phase = 'racing';
    state.raceTime = 47.32;
    player.lap = 1;
    player.lapTimes = [31.4];
    player.lapStartTime = 31.4;
    vex.lap = 1;
    vex.lapTimes = [31.1];
    nova.lap = 1;
    nova.lapTimes = [32.0];
    placeCar(player, TRACK.length - 168, -12, 420);
    placeCar(vex, TRACK.length - 58, 22, 415);
    placeCar(nova, TRACK.length - 318, -28, 430);
    setPositions(state, [2, 1, 3]);
  }
  // Progress drives the standings; recompute it from the posed lap/dist.
  for (const car of state.cars) {
    car.progress = car.lap * TRACK.length + car.dist;
  }
  state.camera.x = player.x;
  state.camera.y = player.y;
  return true;
}

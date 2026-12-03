// Ember Ridge Rally — boot and game loop. The state machine is small on
// purpose: title, countdown, racing, paused, finished. Everything else
// (physics, AI, drawing, sound) lives in its own file; this one only wires
// them together, runs the frames, and answers the keyboard and the mouse.

import { CONFIG } from './config.js';
import { TRACK, nearestOnTrack } from './track.js';
import { createCar, updateCar, collideCars } from './car-physics.js';
import { createAI, updateAI } from './opponents.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld } from './render.js';
import { drawHUD, drawCountdown, drawTitle, drawPause, drawResults } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const input = createInput(canvas);
const audio = createAudio();
const query = new URLSearchParams(window.location.search);

function freshState() {
  const cars = CONFIG.cars.map((spec) => createCar(spec));
  return {
    phase: 'title', // title | countdown | racing | paused | finished
    countdownT: 3,
    lastCountBeep: 4,
    raceTime: 0,
    cars,
    drivers: cars.slice(1).map((car, i) => createAI(car, i + 1)),
    playerDriver: createAI(cars[0], 0.5),
    particles: [],
    skidMarks: [],
    camera: { x: cars[0].x, y: cars[0].y },
    trackLength: TRACK.length,
    muted: false,
    frozen: false, // staged screenshot scenes do not simulate
    ui: {},
    frames: 0,
  };
}

let state = freshState();
const shotMode = applyShot(state, query);

function resetToCountdown() {
  const muted = state.muted;
  state = freshState();
  state.muted = muted;
  state.phase = 'countdown';
  state.countdownT = 3;
  state.lastCountBeep = 4;
}

function startCountdown() {
  audio.unlock();
  state.phase = 'countdown';
  state.countdownT = 3;
  state.lastCountBeep = 4;
  audio.countdown(false);
}

function rankPositions() {
  const order = [...state.cars].sort((a, b) => b.progress - a.progress);
  order.forEach((car, i) => {
    car.position = i + 1;
  });
}

function spawnParticles(car, dt) {
  const speed = Math.abs(car.speed);
  if (speed < 60) return;
  if (car.offTrack && Math.random() < 0.6) {
    state.particles.push({
      x: car.x + (Math.random() - 0.5) * 30,
      y: car.y + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
      size: 9 + Math.random() * 8,
      life: 0.7,
      maxLife: 0.7,
      color: 'rgba(198,164,120,A)',
    });
  }
  if (car.drifting) {
    state.particles.push({
      x: car.x - Math.cos(car.angle) * 24 + (Math.random() - 0.5) * 16,
      y: car.y - Math.sin(car.angle) * 24 + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 20,
      vy: (Math.random() - 0.5) * 20,
      size: 11 + Math.random() * 9,
      life: 0.55,
      maxLife: 0.55,
      color: 'rgba(165,165,170,A)',
    });
    // Two skid marks, one per rear wheel.
    const px = car.x - Math.cos(car.angle) * 20;
    const py = car.y - Math.sin(car.angle) * 20;
    const nx = -Math.sin(car.angle);
    const ny = Math.cos(car.angle);
    state.skidMarks.push({
      x1: px + nx * 13,
      y1: py + ny * 13,
      x2: px + nx * 13 - Math.cos(car.angle) * speed * dt * 1.4,
      y2: py + ny * 13 - Math.sin(car.angle) * speed * dt * 1.4,
      life: 1,
    });
    state.skidMarks.push({
      x1: px - nx * 13,
      y1: py - ny * 13,
      x2: px - nx * 13 - Math.cos(car.angle) * speed * dt * 1.4,
      y2: py - ny * 13 - Math.sin(car.angle) * speed * dt * 1.4,
      life: 1,
    });
  }
  if (state.skidMarks.length > 420) state.skidMarks.splice(0, state.skidMarks.length - 420);
  if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const m of state.skidMarks) m.life -= dt * 0.12;
  state.skidMarks = state.skidMarks.filter((m) => m.life > 0);
}

function hitButton(rect, click) {
  return (
    rect &&
    click &&
    click.x >= rect.x &&
    click.x <= rect.x + rect.w &&
    click.y >= rect.y &&
    click.y <= rect.y + rect.h
  );
}

function step(dt) {
  const pressed = input.pressed;
  const click = input.click;

  if (pressed.mute) state.muted = audio.toggleMute();
  if (pressed.restart && state.phase !== 'title') resetToCountdown();

  if (state.phase === 'title') {
    if (pressed.enter || hitButton(state.ui.startBtn, click)) startCountdown();
  } else if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdownT);
    state.countdownT -= dt;
    const after = Math.ceil(state.countdownT);
    if (after < before && after >= 0) audio.countdown(after === 0);
    if (state.countdownT <= 0) {
      state.phase = 'racing';
      state.raceTime = 0;
      for (const car of state.cars) car.lapStartTime = 0;
      audio.countdown(true);
    }
  } else if (state.phase === 'racing') {
    if (pressed.pause) {
      state.phase = 'paused';
    } else {
      state.raceTime += dt;
      const player = state.cars[0];
      const lapsBefore = player.lap;
      // The player drives; the test hook lets a script drive instead.
      const drive = window.__autodrive
        ? updateAI(state.playerDriver, state.cars, state.raceTime)
        : input.drive();
      updateCar(player, drive, dt, state.raceTime);
      state.drivers.forEach((driver) => {
        updateCar(driver.car, updateAI(driver, state.cars, state.raceTime), dt, state.raceTime);
      });
      if (player.lap > lapsBefore && player.lap >= 1 && player.lap < CONFIG.laps) audio.lap();
      // Bumps between every pair.
      for (let i = 0; i < state.cars.length; i++) {
        for (let j = i + 1; j < state.cars.length; j++) {
          if (collideCars(state.cars[i], state.cars[j])) {
            audio.bump();
            for (let k = 0; k < 8; k++) {
              state.particles.push({
                x: (state.cars[i].x + state.cars[j].x) / 2,
                y: (state.cars[i].y + state.cars[j].y) / 2,
                vx: (Math.random() - 0.5) * 160,
                vy: (Math.random() - 0.5) * 160,
                size: 3 + Math.random() * 3,
                life: 0.35,
                maxLife: 0.35,
                color: 'rgba(255,210,90,A)',
              });
            }
          }
        }
      }
      for (const car of state.cars) spawnParticles(car, dt);
      updateParticles(dt);
      rankPositions();
      if (player.finished) {
        state.phase = 'finished';
        audio.finish();
      }
    }
  } else if (state.phase === 'paused') {
    if (pressed.pause || hitButton(state.ui.resumeBtn, click)) state.phase = 'racing';
    if (hitButton(state.ui.restartBtn, click)) resetToCountdown();
  } else if (state.phase === 'finished') {
    if (hitButton(state.ui.restartBtn, click)) resetToCountdown();
  }

  // Camera follows the player, leaning into the velocity.
  const player = state.cars[0];
  const lookX = Math.cos(player.angle) * player.speed * 0.22;
  const lookY = Math.sin(player.angle) * player.speed * 0.22;
  state.camera.x += (player.x + lookX - state.camera.x) * Math.min(1, dt * 5);
  state.camera.y += (player.y + lookY - state.camera.y) * Math.min(1, dt * 5);
  state.camera.x = Math.max(CONFIG.canvasWidth / 2 - 100, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth / 2 + 100, state.camera.x));
  state.camera.y = Math.max(CONFIG.canvasHeight / 2 - 100, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight / 2 + 100, state.camera.y));

  // Engine sound follows the player's pace.
  const speedNorm = Math.min(1, Math.abs(player.speed) / CONFIG.physics.maxSpeed);
  audio.update(state.phase === 'racing' ? speedNorm : speedNorm * 0.4, player.drifting && state.phase === 'racing', player.offTrack);

  input.consume();
}

function draw() {
  ctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  drawWorld(ctx, state, state.camera);
  if (state.phase === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHUD(ctx, state);
    if (state.phase === 'countdown') drawCountdown(ctx, state);
    else if (state.phase === 'paused') drawPause(ctx, state);
    else if (state.phase === 'finished') drawResults(ctx, state);
  }
  // A small status line for automated checks; invisible to the eye at 1px.
  const player = state.cars[0];
  const status = document.getElementById('status');
  if (status) {
    status.textContent = `phase ${state.phase} lap ${Math.max(1, Math.min(player.lap + 1, CONFIG.laps))}/${CONFIG.laps} pos ${player.position} speed ${Math.round(
      Math.abs(player.speed) * CONFIG.physics.kmhPerPxPerSec,
    )} kmh time ${state.raceTime.toFixed(1)}`;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (!state.frozen) step(dt);
  else input.consume();
  draw();
  state.frames++;
  if (shotMode && state.frames >= 2) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// Test hooks: a scripted play-through reads the race through __game, drives
// with __autodrive, and waits on __shotReady for staged screenshots.
window.__game = {
  get phase() {
    return state.phase;
  },
  get lap() {
    return state.cars[0].lap;
  },
  get lapsCompleted() {
    return state.cars[0].lap;
  },
  get speedKmh() {
    return Math.round(Math.abs(state.cars[0].speed) * CONFIG.physics.kmhPerPxPerSec);
  },
  get speed() {
    return state.cars[0].speed;
  },
  get position() {
    return state.cars[0].position;
  },
  get raceTime() {
    return state.raceTime;
  },
  get cars() {
    return state.cars.map((c) => ({
      name: c.name,
      lap: c.lap,
      progress: Math.round(c.progress),
      speedKmh: Math.round(Math.abs(c.speed) * CONFIG.physics.kmhPerPxPerSec),
      finished: c.finished,
      offTrack: c.offTrack,
      drifting: c.drifting,
      dist: Math.round(c.dist),
      lateral: Math.round(nearestOnTrack(c.x, c.y, c.lastIndex).lateral),
      x: Math.round(c.x),
      y: Math.round(c.y),
      angle: Math.round(c.angle * 100) / 100,
    }));
  },
};

requestAnimationFrame(frame);

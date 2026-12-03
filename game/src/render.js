// Rendering: everything the eye sees, drawn on one canvas. The world is
// drawn under a camera that follows the player; the HUD is drawn separately
// in screen space. Cars are told apart by silhouette, not just colour:
// a coupe with a spoiler, a boxy hatchback, and a narrow open-wheeler with
// exposed wheels. Dusk means headlights, dust, and long shadows.

import { CONFIG } from './config.js';
import { TRACK, nearestOnTrack, startLine } from './track.js';
import { mulberry32, range } from './random.js';

// Canyon dressing, placed once from a fixed seed and never moved.
let decoration = null;
function buildDecoration() {
  const rand = mulberry32(20261202);
  const speckles = [];
  const rocks = [];
  const cacti = [];
  const mesas = [];
  for (let i = 0; i < 900; i++) {
    speckles.push({ x: rand() * CONFIG.worldWidth, y: rand() * CONFIG.worldHeight, r: range(rand, 1, 3.2) });
  }
  for (let i = 0; i < 90; i++) {
    const x = rand() * CONFIG.worldWidth;
    const y = rand() * CONFIG.worldHeight;
    const near = nearestOnTrack(x, y, 0);
    if (Math.abs(near.lateral) < 170) continue;
    rocks.push({ x, y, r: range(rand, 4, 11) });
  }
  for (let i = 0; i < 46; i++) {
    const x = rand() * CONFIG.worldWidth;
    const y = rand() * CONFIG.worldHeight;
    const near = nearestOnTrack(x, y, 0);
    if (Math.abs(near.lateral) < 160) continue;
    cacti.push({ x, y, h: range(rand, 18, 34) });
  }
  // Mesas hug the world edges so the track always stays readable.
  for (let i = 0; i < 14; i++) {
    const edge = i % 4;
    const x = edge === 0 ? range(rand, 60, 300) : edge === 1 ? range(rand, 2100, 2340) : range(rand, 300, 2100);
    const y = edge === 2 ? range(rand, 60, 220) : edge === 3 ? range(rand, 1380, 1540) : range(rand, 220, 1380);
    const near = nearestOnTrack(x, y, 0);
    if (Math.abs(near.lateral) < 220) continue;
    mesas.push({ x, y, rx: range(rand, 120, 260), ry: range(rand, 50, 110) });
  }
  // Corner sharpness per sample, signed: positive when the road bends one
  // way, negative the other. The curbs go on the outside of the bend.
  const pts = TRACK.points;
  const sharp = pts.map((p, i) => {
    const a = pts[(i - 14 + pts.length) % pts.length].angle;
    const b = pts[(i + 14) % pts.length].angle;
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  });
  decoration = { speckles, rocks, cacti, mesas, sharp };
}

function tracePath(ctx, offset) {
  const pts = TRACK.points;
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    const nx = -Math.sin(p.angle) * offset;
    const ny = Math.cos(p.angle) * offset;
    if (i === 0) ctx.moveTo(p.x + nx, p.y + ny);
    else ctx.lineTo(p.x + nx, p.y + ny);
  }
  ctx.closePath();
}

function strokeCentreline(ctx, width, style, dash) {
  const pts = TRACK.points;
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow, offset down-sun.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 30, 19, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  const flash = car.bumped > 0.45;
  if (car.silhouette === 'openwheel') {
    // Narrow body, four exposed wheels.
    ctx.fillStyle = '#151312';
    for (const [wx, wy] of [[-16, -17], [16, -17], [-16, 17], [16, 17]]) {
      ctx.beginPath();
      ctx.arc(wx, wy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = car.color;
    roundRect(ctx, -26, -11, 52, 22, 9);
    ctx.fill();
    ctx.fillStyle = '#1b1e26';
    roundRect(ctx, -4, -8, 16, 16, 5);
    ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.beginPath();
    ctx.arc(-14, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (car.silhouette === 'hatch') {
    ctx.fillStyle = car.color;
    roundRect(ctx, -23, -16, 46, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#1b1e26';
    roundRect(ctx, -2, -12, 15, 24, 5);
    ctx.fill();
    ctx.fillStyle = car.accent;
    roundRect(ctx, -20, -13, 6, 26, 3);
    ctx.fill();
    ctx.fillStyle = '#f5efe4';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -10, 0);
  } else {
    // Coupe: long nose, spoiler, roof number.
    ctx.fillStyle = car.color;
    roundRect(ctx, -27, -15, 54, 30, 10);
    ctx.fill();
    ctx.fillStyle = '#1b1e26';
    roundRect(ctx, -6, -11, 17, 22, 6);
    ctx.fill();
    ctx.fillStyle = car.accent;
    roundRect(ctx, 22, -15, 5, 30, 2);
    ctx.fill();
    ctx.fillStyle = '#f5efe4';
    ctx.beginPath();
    ctx.arc(-12, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#151312';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -12, 0.5);
  }
  // Headlights: two bright dots at the nose.
  ctx.fillStyle = '#fff6c9';
  ctx.beginPath();
  ctx.arc(26, -9, 2.6, 0, Math.PI * 2);
  ctx.arc(26, 9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (flash) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, -29, -17, 58, 34, 10);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeadlightCone(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const grad = ctx.createLinearGradient(24, 0, 230, 0);
  grad.addColorStop(0, 'rgba(255, 240, 180, 0.20)');
  grad.addColorStop(1, 'rgba(255, 240, 180, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(24, -8);
  ctx.lineTo(230, -52);
  ctx.lineTo(230, 52);
  ctx.lineTo(24, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawWorld(ctx, state, camera) {
  if (!decoration) buildDecoration();
  const pal = CONFIG.palette;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.save();
  ctx.translate(Math.round(W / 2 - camera.x), Math.round(H / 2 - camera.y));

  // Canyon floor.
  ctx.fillStyle = pal.ground;
  ctx.fillRect(camera.x - W / 2 - 40, camera.y - H / 2 - 40, W + 80, H + 80);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (const s of decoration.speckles) {
    if (Math.abs(s.x - camera.x) > W / 2 + 20 || Math.abs(s.y - camera.y) > H / 2 + 20) continue;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  // Mesas.
  for (const m of decoration.mesas) {
    ctx.fillStyle = pal.mesa;
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.mesaTop;
    ctx.beginPath();
    ctx.ellipse(m.x, m.y - 6, m.rx * 0.82, m.ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rocks and cacti.
  ctx.fillStyle = '#54402e';
  for (const r of decoration.rocks) {
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#3f7a3a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const c of decoration.cacti) {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x, c.y - c.h);
    ctx.moveTo(c.x, c.y - c.h * 0.55);
    ctx.lineTo(c.x - 7, c.y - c.h * 0.7);
    ctx.moveTo(c.x, c.y - c.h * 0.7);
    ctx.lineTo(c.x + 7, c.y - c.h * 0.85);
    ctx.stroke();
  }

  // Dirt runoff, then asphalt.
  tracePath(ctx, 0);
  ctx.fillStyle = pal.dirt;
  ctx.lineWidth = CONFIG.runoffHalfWidth * 2;
  ctx.strokeStyle = pal.dirt;
  ctx.stroke();
  ctx.fillStyle = pal.asphalt;
  ctx.lineWidth = CONFIG.trackHalfWidth * 2;
  ctx.strokeStyle = pal.asphalt;
  ctx.stroke();

  // Edge lines.
  strokeCentreline(ctx, 2.5, pal.asphaltEdge, []);
  tracePath(ctx, CONFIG.trackHalfWidth - 4);
  ctx.strokeStyle = 'rgba(232,226,212,0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  tracePath(ctx, -CONFIG.trackHalfWidth + 4);
  ctx.stroke();

  // Red/white curbs where the road bends hard, on the outside of the bend
  // only, each tick turned to lie along the road like a real kerb strip.
  const pts = TRACK.points;
  for (let i = 0; i < pts.length; i += 2) {
    if (Math.abs(decoration.sharp[i]) < 0.42) continue;
    const p = pts[i];
    // Positive bend turns one way, negative the other; the outside is the
    // side the road bends away from (negative lateral is the left side).
    const side = decoration.sharp[i] > 0 ? -1 : 1;
    const off = side * (CONFIG.trackHalfWidth - 10);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const red = Math.floor(i / 2) % 2 === 0;
    ctx.fillStyle = red ? pal.curbRed : pal.curbWhite;
    ctx.save();
    ctx.translate(p.x + nx * off, p.y + ny * off);
    ctx.rotate(p.angle);
    ctx.fillRect(-8, -5, 16, 10);
    ctx.restore();
  }

  // Centre dashes.
  ctx.save();
  ctx.setLineDash([26, 34]);
  strokeCentreline(ctx, 3, pal.centerLine, [26, 34]);
  ctx.restore();

  // Checkered start/finish line.
  const line = startLine();
  const cols = 8;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const t = (c + 0.5) / cols;
      const s = (r + 0.5) / rows;
      const x = line.x1 + (line.x2 - line.x1) * t + Math.cos(line.angle) * (s - 0.5) * 14;
      const y = line.y1 + (line.y2 - line.y1) * t + Math.sin(line.angle) * (s - 0.5) * 14;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5efe4' : '#151312';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(line.angle);
      ctx.fillRect(-8, -7.5, 16, 15);
      ctx.restore();
    }
  }

  // Skid marks, fading.
  for (const m of state.skidMarks) {
    ctx.strokeStyle = `rgba(12, 10, 12, ${0.5 * m.life})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }

  // Particles: dust, smoke, sparks.
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color.replace('A', a.toFixed(2));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  // Cars, back to front by position so the leader draws last.
  const order = [...state.cars].sort((a, b) => a.progress - b.progress);
  for (const car of order) drawHeadlightCone(ctx, car);
  for (const car of order) drawCar(ctx, car);

  ctx.restore();
}

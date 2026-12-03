// Track geometry: a closed Catmull-Rom loop through the config control points,
// resampled at even arc-length steps so distance along the track maps to an
// index by division. Every race question — where is a car, how far along is
// it, which way does the road point, how sharp is the corner ahead — is
// answered from this one table.

import { CONFIG } from './config.js';

const SAMPLE_STEP = 12; // pixels between resampled centreline points

// One Catmull-Rom segment between p1 and p2, with p0/p3 as neighbours.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

function buildTrack() {
  const pts = CONFIG.controlPoints;
  const n = pts.length;
  // Dense raw samples first.
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < 40; k++) raw.push(catmullRom(p0, p1, p2, p3, k / 40));
  }
  // Resample at even arc length.
  const points = [];
  let acc = 0;
  let prev = raw[0];
  let nextTarget = 0;
  for (let i = 1; i <= raw.length; i++) {
    const cur = raw[i % raw.length];
    const dx = cur[0] - prev[0];
    const dy = cur[1] - prev[1];
    const seg = Math.hypot(dx, dy);
    acc += seg;
    while (acc >= nextTarget) {
      const t = seg === 0 ? 0 : (nextTarget - (acc - seg)) / seg;
      const x = prev[0] + dx * t;
      const y = prev[1] + dy * t;
      points.push({ x, y, dist: nextTarget });
      nextTarget += SAMPLE_STEP;
    }
    prev = cur;
  }
  const length = nextTarget - SAMPLE_STEP;
  // Heading at each point, from its neighbours.
  for (let i = 0; i < points.length; i++) {
    const a = points[(i - 1 + points.length) % points.length];
    const b = points[(i + 1) % points.length];
    points[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return { points, length, step: SAMPLE_STEP };
}

export const TRACK = buildTrack();

// Centreline point at a distance along the loop (wraps).
export function pointAt(dist) {
  const count = TRACK.points.length;
  let d = ((dist % TRACK.length) + TRACK.length) % TRACK.length;
  const idx = Math.floor(d / TRACK.step) % count;
  return TRACK.points[idx];
}

// How sharp the road is a given distance ahead of a point: the heading change
// over that lookahead, in radians. The AI brakes on this; the player feels it.
export function curvatureAhead(dist, lookahead) {
  const a = pointAt(dist).angle;
  const b = pointAt(dist + lookahead).angle;
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

// Nearest centreline sample to (x, y). A hint index (the car's last sample)
// keeps the search local; a full sweep is the fallback when the hint is stale.
export function nearestOnTrack(x, y, hintIndex = 0) {
  const pts = TRACK.points;
  const count = pts.length;
  const scan = (from, to) => {
    let best = -1;
    let bestD = Infinity;
    for (let i = from; i < to; i++) {
      const idx = ((i % count) + count) % count;
      const dx = pts[idx].x - x;
      const dy = pts[idx].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    }
    return { index: best, distSq: bestD };
  };
  let found = scan(hintIndex - 48, hintIndex + 48);
  if (found.distSq > 400 * 400) found = scan(0, count);
  const p = pts[found.index];
  const dx = x - p.x;
  const dy = y - p.y;
  // Signed lateral offset: positive is left of the driving direction.
  const lateral = -dx * Math.sin(p.angle) + dy * Math.cos(p.angle);
  return {
    index: found.index,
    dist: found.index * TRACK.step,
    lateral,
    onTrack: Math.abs(lateral) <= CONFIG.trackHalfWidth,
    onRunoff: Math.abs(lateral) <= CONFIG.runoffHalfWidth,
  };
}

// The start/finish line sits at centreline sample 0, across the road.
export function startLine() {
  const p = TRACK.points[0];
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  const hw = CONFIG.trackHalfWidth + 6;
  return {
    x1: p.x - nx * hw,
    y1: p.y - ny * hw,
    x2: p.x + nx * hw,
    y2: p.y + ny * hw,
    cx: p.x,
    cy: p.y,
    angle: p.angle,
  };
}

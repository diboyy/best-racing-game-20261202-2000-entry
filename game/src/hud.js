// HUD and screens, all drawn in screen space so they never sit on the road:
// a top bar with lap, position, speed, race time and best lap, a thin lap
// progress bar under it, the 3-2-1-GO lights, and the title, pause and
// results panels. Each panel records its button rectangles on the state so
// the main loop can answer mouse clicks.

import { CONFIG } from './config.js';

export function formatTime(s) {
  if (s === null || s === undefined || !Number.isFinite(s)) return '--:--.--';
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(2)}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : '3rd';
}

export function drawHUD(ctx, state) {
  const pal = CONFIG.palette;
  const player = state.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * CONFIG.physics.kmhPerPxPerSec);
  const lapShown = Math.max(1, Math.min(player.lap + 1, CONFIG.laps));
  const best = player.lapTimes.length > 0 ? Math.min(...player.lapTimes) : null;

  ctx.fillStyle = pal.hudBar;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, 58);
  ctx.fillStyle = 'rgba(255,179,71,0.9)';
  ctx.fillRect(0, 58, CONFIG.canvasWidth, 2);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.hudText;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${lapShown}/${CONFIG.laps}`, 18, 26);
  ctx.fillStyle = ordinal(player.position) === '1st' ? '#ffd23e' : pal.hudText;
  ctx.fillText(ordinal(player.position), 150, 26);

  ctx.textAlign = 'center';
  ctx.fillStyle = pal.hudText;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${kmh}`, CONFIG.canvasWidth / 2 - 18, 28);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = pal.hudAccent;
  ctx.fillText('km/h', CONFIG.canvasWidth / 2 + 38, 30);

  ctx.textAlign = 'right';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = pal.hudText;
  ctx.fillText(`TIME ${formatTime(state.raceTime)}`, CONFIG.canvasWidth - 18, 20);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = pal.hudAccent;
  ctx.fillText(`BEST ${formatTime(best)}`, CONFIG.canvasWidth - 18, 44);

  // Lap progress: the player's distance around the current lap. Before the
  // start the bar reads empty, not nearly full (the grid sits just before
  // the line, which is the end of the loop, not the start of a lap).
  const frac =
    player.lap < 0 || state.trackLength <= 0
      ? 0
      : (player.dist % state.trackLength) / state.trackLength;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(18, 64, 260, 6);
  ctx.fillStyle = pal.hudAccent;
  ctx.fillRect(18, 64, 260 * frac, 6);
  ctx.fillStyle = pal.hudText;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP PROGRESS', 286, 67);

  if (state.muted) {
    ctx.fillStyle = pal.hudAccent;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MUTED (M)', CONFIG.canvasWidth / 2, 84);
  }
}

export function drawCountdown(ctx, state) {
  const cx = CONFIG.canvasWidth / 2;
  const cy = 190;
  const lights = ['3', '2', '1'];
  const shown = Math.min(2, Math.floor(state.countdownT));
  for (let i = 0; i < 3; i++) {
    const lit = i === 2 - shown || (state.countdownT <= 0.05 && i === 2);
    const x = cx + (i - 1) * 92;
    ctx.beginPath();
    ctx.arc(x, cy, 34, 0, Math.PI * 2);
    ctx.fillStyle = lit ? (i === 2 ? '#37d67a' : '#e5484d') : 'rgba(20,16,18,0.75)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f5efe4';
    ctx.stroke();
    ctx.fillStyle = '#f5efe4';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lights[i], x, cy + 1);
  }
  const label = state.countdownT > 0 ? 'GET READY' : 'GO!';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + 92);
}

function button(ctx, x, y, w, h, label) {
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = '#1b1208';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  return { x, y, w, h };
}

export function drawTitle(ctx, state) {
  const cx = CONFIG.canvasWidth / 2;
  ctx.fillStyle = 'rgba(10, 8, 10, 0.62)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBER RIDGE RALLY', cx, 170);
  ctx.fillStyle = '#f5efe4';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('A dusk canyon rally — 3 laps, 3 cars, one hairpin.', cx, 222);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#d8cfc0';
  ctx.fillText('Arrows / WASD to drive  ·  brake early for the hairpin  ·  stay on the asphalt', cx, 268);
  ctx.fillText('P pause  ·  R restart  ·  M mute  ·  or click START', cx, 298);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#9b5cff';
  ctx.fillText('VEX (teal) and NOVA (violet) start ahead of you. Chase them down.', cx, 340);
  state.ui.startBtn = button(ctx, cx - 130, 400, 260, 62, 'START RACE');
  ctx.fillStyle = 'rgba(245,239,228,0.75)';
  ctx.font = '16px sans-serif';
  ctx.fillText('Best lap and race time are kept on the top bar.', cx, 500);
}

export function drawPause(ctx, state) {
  const cx = CONFIG.canvasWidth / 2;
  ctx.fillStyle = 'rgba(10, 8, 10, 0.6)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.fillStyle = '#f5efe4';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', cx, 260);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#d8cfc0';
  ctx.fillText('P to resume  ·  R to restart', cx, 310);
  state.ui.resumeBtn = button(ctx, cx - 260, 360, 240, 58, 'RESUME');
  state.ui.restartBtn = button(ctx, cx + 20, 360, 240, 58, 'RESTART');
}

export function drawResults(ctx, state) {
  const cx = CONFIG.canvasWidth / 2;
  ctx.fillStyle = 'rgba(10, 8, 10, 0.78)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  const player = state.cars[0];
  ctx.textAlign = 'center';
  ctx.fillStyle = player.position === 1 ? '#ffd23e' : '#f5efe4';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(
    player.position === 1 ? 'YOU WIN THE RALLY!' : `FINISHED ${ordinal(player.position).toUpperCase()}`,
    cx,
    130,
  );
  ctx.fillStyle = '#f5efe4';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(
    `Total ${formatTime(player.finishTime)}   ·   Best lap ${formatTime(
      player.lapTimes.length ? Math.min(...player.lapTimes) : null,
    )}`,
    cx,
    180,
  );

  // Standings, ranked by finish time where known, else by progress.
  const rows = [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ctx.font = 'bold 22px sans-serif';
  rows.forEach((car, i) => {
    const y = 250 + i * 52;
    const time = car.finished
      ? formatTime(car.finishTime)
      : `+${Math.max(0, Math.round((rows[0].progress - car.progress) / 10))} m behind`;
    ctx.fillStyle = car.color;
    ctx.fillRect(cx - 260, y - 18, 26, 26);
    ctx.fillStyle = '#f5efe4';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.name}`, cx - 220, y - 4);
    ctx.textAlign = 'right';
    ctx.fillText(time, cx + 260, y - 4);
  });
  ctx.textAlign = 'center';
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#d8cfc0';
  ctx.fillText('Press R or click below to race again.', cx, 440);
  state.ui.restartBtn = button(ctx, cx - 130, 470, 260, 58, 'RACE AGAIN');
}

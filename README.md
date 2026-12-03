# Ember Ridge Rally

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/diboyy/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/diboyy/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original racing game for the [best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000): a dusk canyon rally around Ember Ridge — a closed loop with a hairpin at the west end, an S-curve across the north straight, and a long start/finish straight. You start last on the grid behind VEX and NOVA; brake early for the hairpin, hold the asphalt, drift the S-curve, and take the win over 3 laps.

## How to play

Open `game/index.html` in desktop Chrome — no build step, no network, everything is static files under `game/`.

- **Drive:** ↑ ↓ / W S throttle and brake, ← → / A D to steer
- **Start:** ENTER or click START RACE, then launch on the green light
- **Race:** 3 laps against VEX (teal hatchback) and NOVA (violet open-wheeler); the lap counter, position, speed, race time and best lap stay on the top bar
- **Corners:** brake early — the hairpin punishes late braking, and the dirt off the asphalt bogs you down
- **Drift:** hard steering at speed slides the tail out, leaves skid marks and costs pace
- **P:** pause · **R:** instant restart · **M:** mute

## What's in the game

- A recognisable canyon circuit with a hairpin, an S-curve, red/white curbs, a checkered start/finish line, and headlight cones for the dusk light
- Two AI rivals with different cars, speeds and racing lines, plus gentle rubber-banding so the field stays close for the whole race
- 3-lap races with a 3-2-1-GO start, lap times, best lap, live positions, collisions with sparks, dust off-track and tyre smoke while drifting
- Title, countdown, pause and results screens; the results screen shows the final standings with total and best-lap times
- Synthesised WebAudio effects (engine, skid, beeps, finish jingle) — no audio files

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot, state machine, 60fps loop
- `game/src/config.js` — all tuning in one place; `game/src/random.js` — seeded RNG
- `game/src/track.js` — the canyon loop: Catmull-Rom centreline, progress, curvature
- `game/src/car-physics.js` — arcade handling, drift, off-track slowdown, bumps
- `game/src/opponents.js` — the AI drivers: racing lines, early braking, rubber-band
- `game/src/input.js` — keyboard + pointer; `game/src/audio.js` — synthesised sound
- `game/src/render.js` — the canyon, the track, the cars, particles, skid marks
- `game/src/hud.js` — HUD bar, countdown lights, title/pause/results screens
- `game/src/shots.js` — deterministic staged scenes for the screenshots (`?shot=play|start|corner|finish`)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.

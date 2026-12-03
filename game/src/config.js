// Ember Ridge Rally — all tuning in one place.
// A dusk canyon rally: one closed loop with a hairpin at the west end,
// an S-curve across the north straight and a long start/finish straight
// along the south edge. Everything here is plain data, no logic.

export const CONFIG = {
  // World the track lives in (canvas is 1280x720, camera follows the car).
  worldWidth: 2400,
  worldHeight: 1600,
  canvasWidth: 1280,
  canvasHeight: 720,

  laps: 3,

  // Track ribbon: asphalt half-width, then dirt runoff half-width.
  trackHalfWidth: 58,
  runoffHalfWidth: 92,

  // Closed-loop control points, driving order, start/finish mid-way along
  // the south straight so the grid launches straight down it (the road
  // there points east; a grid on the hairpin exit would make the cars
  // turn ~150 degrees from a standstill and arc off the road).
  // The loop runs: south straight east, right sweeper up, S-curve west across
  // the top, then the hairpin down the west end back onto the start straight.
  controlPoints: [
    [1000, 1290], // start/finish
    [1650, 1260],
    [2000, 1100], // right sweeper
    [2120, 820],
    [2050, 520],
    [1750, 360], // S-curve: dip south
    [1450, 470],
    [1150, 350], // S-curve: rise north
    [800, 400],
    [520, 600], // hairpin entry
    [380, 900], // hairpin tip
    [430, 1150], // hairpin exit
    [350, 1250],
  ],

  // Car physics (pixels, seconds).
  physics: {
    accel: 310,
    brake: 560,
    reverseAccel: 220,
    maxSpeed: 540, // ~194 km/h on the HUD scale
    maxReverseSpeed: 130,
    // Steering: radians per second at full lock, scaled by speed below.
    steerRate: 2.9,
    // Off the asphalt the car bogs down in the dirt.
    offTrackAccelFactor: 0.45,
    offTrackMaxSpeedFactor: 0.52,
    // Drift: hard steering above this speed slides the tail out.
    driftSpeed: 300,
    driftScrub: 0.55, // extra drag while drifting
    kmhPerPxPerSec: 0.36,
  },

  // The three cars on the grid. The player starts last, so the race is a fight.
  cars: [
    {
      id: 'you',
      name: 'YOU',
      color: '#ff7a1a', // ember orange rally coupe
      accent: '#ffd23e',
      silhouette: 'coupe',
      number: 7,
      maxSpeedFactor: 1.0,
      skill: 1.0,
      gridOffset: -210, // metres behind the line, in track distance
      lateral: 0,
    },
    {
      id: 'vex',
      name: 'VEX',
      color: '#17b8a6', // teal hatchback
      accent: '#e8fff9',
      silhouette: 'hatch',
      number: 23,
      maxSpeedFactor: 0.965,
      skill: 0.97,
      gridOffset: -55,
      lateral: -30,
    },
    {
      id: 'nova',
      name: 'NOVA',
      color: '#9b5cff', // violet open-wheeler
      accent: '#efe4ff',
      silhouette: 'openwheel',
      number: 41,
      maxSpeedFactor: 0.945,
      skill: 0.94,
      gridOffset: -135,
      lateral: 30,
    },
  ],

  // Dusk palette for the canyon floor and the HUD.
  palette: {
    ground: '#3a2a22',
    groundDark: '#2e211b',
    mesa: '#4a3226',
    mesaTop: '#5d4030',
    asphalt: '#33363d',
    asphaltEdge: '#4b5058',
    curbRed: '#c33b2f',
    curbWhite: '#e8e2d4',
    centerLine: '#c9b458',
    dirt: '#6b4a33',
    hudBar: 'rgba(12, 10, 14, 0.82)',
    hudText: '#f5efe4',
    hudAccent: '#ffb347',
  },
};

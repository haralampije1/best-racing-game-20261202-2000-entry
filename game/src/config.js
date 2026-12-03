// Every tuning number and colour in one place. The playfield is a fixed 1920x1080 logical area;
// the renderer scales it to fit the window, so no rule below depends on the screen size.

export const FIELD = { width: 1920, height: 1080 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Maximum frames to catch up in one tick (prevents spiral of death on slow tabs). */
export const MAX_FRAME = 0.25;

/** Car physics constants. */
export const CAR = {
  width: 48,
  height: 28,
  mass: 1.0,
  maxSpeed: 420,
  accel: 680,
  brake: 1100,
  drag: 0.985,
  turnRate: 3.2,
  driftTurnRate: 4.8,
  driftThreshold: 0.35,
  grip: 0.85,
  driftGrip: 0.45,
  recoveryRate: 4.0,
};

/** Opponent car types with different personalities. */
export const OPPONENT_TYPES = [
  { name: 'Rookie', maxSpeed: 340, accel: 520, brake: 900, turnRate: 2.8, aggression: 0.3, mistakeRate: 0.15 },
  { name: 'Racer', maxSpeed: 380, accel: 600, brake: 1000, turnRate: 3.0, aggression: 0.5, mistakeRate: 0.08 },
  { name: 'Pro', maxSpeed: 410, accel: 660, brake: 1080, turnRate: 3.3, aggression: 0.7, mistakeRate: 0.04 },
  { name: 'Veteran', maxSpeed: 430, accel: 700, brake: 1150, turnRate: 3.5, aggression: 0.8, mistakeRate: 0.02 },
  { name: 'Champion', maxSpeed: 450, accel: 750, brake: 1200, turnRate: 3.7, aggression: 0.9, mistakeRate: 0.01 },
];

/** Race configuration. */
export const RACE = {
  laps: 3,
  opponentCount: 5,
  startDelay: 2.0,
  countdownTime: 3.0,
};

/** Track definitions: each track is an array of segments. */
export const TRACKS = {
  oval: {
    name: 'Speedway Oval',
    segments: [
      { type: 'straight', length: 600 },
      { type: 'turn', angle: Math.PI, radius: 280, direction: 1 },
      { type: 'straight', length: 600 },
      { type: 'turn', angle: Math.PI, radius: 280, direction: 1 },
    ],
    startGrid: { x: -50, y: 0, angle: 0 },
    laps: 3,
  },
  figure8: {
    name: 'Crossover Circuit',
    segments: [
      { type: 'straight', length: 300 },
      { type: 'turn', angle: Math.PI * 0.75, radius: 200, direction: 1 },
      { type: 'straight', length: 250 },
      { type: 'turn', angle: Math.PI * 0.5, radius: 160, direction: -1 },
      { type: 'straight', length: 200 },
      { type: 'turn', angle: Math.PI * 0.5, radius: 160, direction: 1 },
      { type: 'straight', length: 250 },
      { type: 'turn', angle: Math.PI * 0.75, radius: 200, direction: -1 },
      { type: 'straight', length: 300 },
      { type: 'turn', angle: Math.PI, radius: 240, direction: 1 },
    ],
    startGrid: { x: -50, y: 0, angle: 0 },
    laps: 3,
  },
  circuit: {
    name: 'Apex Grand Prix',
    segments: [
      { type: 'straight', length: 400 },
      { type: 'turn', angle: Math.PI * 0.5, radius: 180, direction: 1 },
      { type: 'straight', length: 350 },
      { type: 'turn', angle: Math.PI * 0.35, radius: 140, direction: -1 },
      { type: 'straight', length: 200 },
      { type: 'turn', angle: Math.PI * 0.6, radius: 220, direction: 1 },
      { type: 'straight', length: 300 },
      { type: 'turn', angle: Math.PI * 0.45, radius: 160, direction: -1 },
      { type: 'straight', length: 250 },
      { type: 'turn', angle: Math.PI * 0.4, radius: 150, direction: 1 },
      { type: 'straight', length: 180 },
      { type: 'turn', angle: Math.PI * 0.3, radius: 130, direction: -1 },
      { type: 'straight', length: 500 },
      { type: 'turn', angle: Math.PI * 0.55, radius: 200, direction: 1 },
    ],
    startGrid: { x: -50, y: 0, angle: 0 },
    laps: 3,
  },
  hairpin: {
    name: 'Hairpin Alley',
    segments: [
      { type: 'straight', length: 450 },
      { type: 'turn', angle: Math.PI * 0.9, radius: 120, direction: 1 },
      { type: 'straight', length: 200 },
      { type: 'turn', angle: Math.PI * 0.95, radius: 110, direction: -1 },
      { type: 'straight', length: 300 },
      { type: 'turn', angle: Math.PI * 0.4, radius: 300, direction: 1 },
      { type: 'straight', length: 250 },
      { type: 'turn', angle: Math.PI * 0.85, radius: 130, direction: -1 },
      { type: 'straight', length: 200 },
      { type: 'turn', angle: Math.PI * 0.45, radius: 280, direction: 1 },
      { type: 'straight', length: 400 },
      { type: 'turn', angle: Math.PI * 0.6, radius: 200, direction: -1 },
    ],
    startGrid: { x: -50, y: 0, angle: 0 },
    laps: 3,
  },
};

/** Current track selection (change to switch tracks). */
export const CURRENT_TRACK = 'circuit';

/** Visual constants. */
export const TRACK_WIDTH = 140;
export const TRACK_EDGE_WIDTH = 8;
export const GRASS_WIDTH = 60;

export const PALETTE = {
  sky: '#0d1218',
  grass: '#0f1a0f',
  grassDark: '#0a120a',
  track: '#1e2428',
  trackDark: '#161a1d',
  trackLine: '#3a4a50',
  trackEdge: '#e8c547',
  rumble: '#ffffff',
  rumbleDark: '#cccccc',
  carPlayer: '#00d4ff',
  carPlayerGlow: '#00ffff',
  carOpponent: '#ff4444',
  carOpponentGlow: '#ff6666',
  uiText: '#e8eef5',
  uiMuted: '#6a7a8a',
  uiAccent: '#00d4ff',
  uiDanger: '#ff4444',
  uiWarning: '#ffcc00',
  uiSuccess: '#00cc66',
  panelBg: '#0d1218',
  panelBorder: '#2a3a44',
  shadow: 'rgba(0, 0, 0, 0.6)',
  finishLine: '#ffffff',
  finishLineAlt: '#ffcc00',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", "Fira Code", "Consolas", monospace';

/** Where the best lap time is kept between visits (this browser only). */
export const BEST_LAP_KEY = 'apex-circuit.bestlap';
export const BEST_RACE_KEY = 'apex-circuit.bestrace';
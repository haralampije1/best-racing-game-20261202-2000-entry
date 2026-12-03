// Race world: manages cars, laps, positions, race state.
import { FIELD, RACE, STEP, CURRENT_TRACK, TRACKS, BEST_LAP_KEY, BEST_RACE_KEY } from './config.js';
import { createTrack, getTrackPosition, isOnTrack } from './track.js';
import { createCar, updateCar, getPlayerInput, createOpponentAI } from './car.js';

export const RACE_STATE = {
  WAITING: 'waiting',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
};

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_CRASH = 4;

function vec2(x, y) { return { x, y }; }
function add(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
function mul(v, s) { return { x: v.x * s, y: v.y * s }; }
function len(v) { return Math.hypot(v.x, v.y); }
function norm(v) { const l = len(v); return l > 0 ? mul(v, 1 / l) : vec2(0, 0); }

export function createWorld(random) {
  const track = createTrack();
  const trackDef = TRACKS[CURRENT_TRACK];

  // Create player car
  const startGrid = trackDef.startGrid;
  const startX = FIELD.width / 2 + startGrid.x;
  const startY = FIELD.height / 2 + startGrid.y;
  const player = createCar(startX, startY, startGrid.angle, 'player');
  player.name = 'You';

  // Create opponent cars
  const opponents = [];
  const opponentCount = RACE.opponentCount;
  for (let i = 0; i < opponentCount; i++) {
    const offsetX = (i % 2 === 0 ? -1 : 1) * 35 * Math.floor(i / 2 + 1);
    const offsetY = -25 - Math.floor(i / 2) * 30;
    const opp = createCar(startX + offsetX, startY + offsetY, startGrid.angle, 'opponent');
    opp.name = TRACKS[CURRENT_TRACK].name === 'Apex Grand Prix' ?
      ['Apex', 'Velocity', 'Momentum', 'Catalyst', 'Zenith'][i] :
      ['Racer', 'Speedster', 'Velocity', 'Momentum', 'Apex'][i];
    opp.ai = createOpponentAI(opp, track, i % 5);
    opponents.push(opp);
  }

  const allCars = [player, ...opponents];

  // Race state
  let state = RACE_STATE.WAITING;
  let countdownTimer = RACE.countdownTime;
  let startDelayTimer = RACE.startDelay;
  let raceTime = 0;
  let events = 0;

  // Best times
  let bestLapTime = Infinity;
  let bestRaceTime = Infinity;
  try {
    bestLapTime = Number.parseFloat(localStorage.getItem(BEST_LAP_KEY) ?? '0') || Infinity;
    bestRaceTime = Number.parseFloat(localStorage.getItem(BEST_RACE_KEY) ?? '0') || Infinity;
  } catch {}

  function saveBestLap(time) {
    if (time < bestLapTime) {
      bestLapTime = time;
      try { localStorage.setItem(BEST_LAP_KEY, String(time)); } catch {}
    }
  }

  function saveBestRace(time) {
    if (time < bestRaceTime) {
      bestRaceTime = time;
      try { localStorage.setItem(BEST_RACE_KEY, String(time)); } catch {}
    }
  }

  function reset() {
    // Reset player
    player.pos = { x: startX, y: startY };
    player.vel = { x: 0, y: 0 };
    player.angle = startGrid.angle;
    player.angularVel = 0;
    player.speed = 0;
    player.lap = 0;
    player.lapDist = 0;
    player.lastLapTime = 0;
    player.currentLapStart = 0;
    player.finished = false;
    player.finishTime = 0;
    player.position = 1;

    // Reset opponents
    for (let i = 0; i < opponents.length; i++) {
      const opp = opponents[i];
      const offsetX = (i % 2 === 0 ? -1 : 1) * 35 * Math.floor(i / 2 + 1);
      const offsetY = -25 - Math.floor(i / 2) * 30;
      opp.pos = { x: startX + offsetX, y: startY + offsetY };
      opp.vel = { x: 0, y: 0 };
      opp.angle = startGrid.angle;
      opp.angularVel = 0;
      opp.speed = 0;
      opp.lap = 0;
      opp.lapDist = 0;
      opp.lastLapTime = 0;
      opp.currentLapStart = 0;
      opp.finished = false;
      opp.finishTime = 0;
      opp.position = i + 2;
    }

    state = RACE_STATE.WAITING;
    countdownTimer = RACE.countdownTime;
    startDelayTimer = RACE.startDelay;
    raceTime = 0;
    events = 0;
  }

  function startRace() {
    state = RACE_STATE.COUNTDOWN;
    countdownTimer = RACE.countdownTime;
    player.currentLapStart = 0;
    opponents.forEach(opp => { opp.currentLapStart = 0; });
  }

  /** Update all cars and race state. */
  function step(dt, playerInput) {
    events = 0;
    raceTime += dt;

    if (state === RACE_STATE.WAITING) {
      // Wait for player input to start
      if (playerInput.accel > 0 || playerInput.brake > 0) {
        startRace();
      }
      return events;
    }

    if (state === RACE_STATE.COUNTDOWN) {
      countdownTimer -= dt;
      if (countdownTimer <= 0) {
        state = RACE_STATE.RACING;
        player.currentLapStart = raceTime;
        opponents.forEach(opp => { opp.currentLapStart = raceTime; });
      }
      // Still update cars during countdown (they rev engines)
      updateAllCars(dt, { accel: 0.3, brake: 0, steer: 0 });
      return events;
    }

    if (state === RACE_STATE.RACING) {
      // Update player
      updateCar(player, playerInput, track, dt, true);
      checkLap(player);

      // Update opponents
      for (const opp of opponents) {
        if (!opp.finished) {
          const aiInput = opp.ai(dt);
          updateCar(opp, aiInput, track, dt, false);
          checkLap(opp);
        }
      }

      // Update positions
      updatePositions();

      // Check finish
      checkFinish();

      return events;
    }

    if (state === RACE_STATE.FINISHED) {
      return events;
    }

    return events;
  }

  function updateAllCars(dt, input) {
    updateCar(player, input, track, dt, true);
    for (const opp of opponents) {
      updateCar(opp, input, track, dt, false);
    }
  }

  function checkLap(car) {
    const tp = getTrackPosition(track, car.pos);
    const trackLen = track.length;

    // Check if crossed start/finish line
    if (car.lapDist > 0 && tp.dist < car.lapDist - trackLen * 0.5) {
      // Completed a lap
      car.lap += 1;
      car.lastLapTime = raceTime - car.currentLapStart;
      car.currentLapStart = raceTime;
      saveBestLap(car.lastLapTime);
      events |= EVENT_LAP;

      if (car === player) {
        // Announce lap
      }
    }
    car.lapDist = tp.dist;
  }

  function updatePositions() {
    // Sort by: laps completed (desc), then lap distance (desc)
    const sorted = [...allCars].sort((a, b) => {
      if (b.lap !== a.lap) return b.lap - a.lap;
      return b.lapDist - a.lapDist;
    });
    sorted.forEach((car, i) => { car.position = i + 1; });
  }

  function checkFinish() {
    const finishedCars = allCars.filter(c => c.finished);
    if (finishedCars.length === 0) {
      // Check if player finished
      if (player.lap >= RACE.laps && !player.finished) {
        player.finished = true;
        player.finishTime = raceTime;
        saveBestRace(raceTime);
        events |= EVENT_FINISH;
      }
      // Check opponents
      for (const opp of opponents) {
        if (opp.lap >= RACE.laps && !opp.finished) {
          opp.finished = true;
          opp.finishTime = raceTime;
          events |= EVENT_FINISH;
        }
      }
    } else if (finishedCars.length === allCars.length) {
      state = RACE_STATE.FINISHED;
    }
  }

  function getCountdownText() {
    if (state === RACE_STATE.COUNTDOWN) {
      const n = Math.ceil(countdownTimer);
      if (n > 0) return String(n);
      return 'GO!';
    }
    return '';
  }

  function getRaceTimeText() {
    if (state === RACE_STATE.RACING || state === RACE_STATE.FINISHED) {
      const t = state === RACE_STATE.FINISHED ? player.finishTime : raceTime;
      const minutes = Math.floor(t / 60);
      const seconds = Math.floor(t % 60);
      const ms = Math.floor((t * 1000) % 1000);
      return `${minutes}:${seconds.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }
    return '0:00.000';
  }

  function getLapTimeText(car) {
    if (car.lastLapTime > 0) {
      const t = car.lastLapTime;
      const minutes = Math.floor(t / 60);
      const seconds = Math.floor(t % 60);
      const ms = Math.floor((t * 1000) % 1000);
      return `${minutes}:${seconds.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }
    return '--:--.---';
  }

  function getBestLapText() {
    if (bestLapTime !== Infinity) {
      const t = bestLapTime;
      const minutes = Math.floor(t / 60);
      const seconds = Math.floor(t % 60);
      const ms = Math.floor((t * 1000) % 1000);
      return `${minutes}:${seconds.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }
    return '--:--.---';
  }

  function getBestRaceText() {
    if (bestRaceTime !== Infinity) {
      const t = bestRaceTime;
      const minutes = Math.floor(t / 60);
      const seconds = Math.floor(t % 60);
      const ms = Math.floor((t * 1000) % 1000);
      return `${minutes}:${seconds.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }
    return '--:--.---';
  }

  function getSpeedKmh(car) {
    return Math.round(car.speed * 3.6 * 0.8); // Scale for game feel
  }

  reset();
  return {
    track,
    player,
    opponents,
    allCars,
    get state() { return state; },
    get countdownTimer() { return countdownTimer; },
    get raceTime() { return raceTime; },
    get bestLapTime() { return bestLapTime; },
    get bestRaceTime() { return bestRaceTime; },
    get events() { return events; },
    step,
    reset,
    startRace,
    getCountdownText,
    getRaceTimeText,
    getLapTimeText,
    getBestLapText,
    getBestRaceText,
    getSpeedKmh,
  };
}
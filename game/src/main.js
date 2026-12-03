// Boot and main loop: input read every frame, world advances in fixed 1/60 s steps,
// renderer paints. Game moves between screens: title, racing, paused, finished.
import { STEP, MAX_FRAME, FIELD } from './config.js';
import { createWorld, RACE_STATE, EVENT_LAP, EVENT_FINISH } from './world.js';
import { createInput, ACTION_PAUSE, ACTION_RESTART, ACTION_MENU } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_RACING, SCREEN_PAUSED, SCREEN_FINISHED } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(() => {
  // Simple seeded random for world creation
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
})();
const renderer = createRenderer(canvas);

function readBestLap() {
  try {
    return Number.parseFloat(localStorage.getItem('apex-circuit.bestlap') ?? '0') || Infinity;
  } catch { return Infinity; }
}

function readBestRace() {
  try {
    return Number.parseFloat(localStorage.getItem('apex-circuit.bestrace') ?? '0') || Infinity;
  } catch { return Infinity; }
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function handleActions(actions) {
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_RACING) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_RACING;
        announce('Racing.');
      }
    }
    if (actions & ACTION_RESTART) {
      if (screen !== SCREEN_TITLE) {
        world.reset();
        screen = SCREEN_TITLE;
        announce('Apex Circuit. Press Space to start.');
      }
    }
    if (actions & ACTION_MENU) {
      if (screen !== SCREEN_TITLE) {
        world.reset();
        screen = SCREEN_TITLE;
        announce('Apex Circuit. Press Space to start.');
      }
    }
    if ((actions & (ACTION_PAUSE | ACTION_RESTART)) && screen === SCREEN_FINISHED) {
      world.reset();
      screen = SCREEN_TITLE;
      announce('Apex Circuit. Press Space to start.');
    }
  }

  function startRace() {
    if (screen === SCREEN_TITLE) {
      world.reset();
      screen = SCREEN_RACING;
      announce('3... 2... 1... GO!');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Idle on title
      return;
    }
    const playerInput = input.getContinuousInput();
    const events = world.step(STEP, playerInput);
    if (events & EVENT_LAP) {
      announce(`Lap ${world.player.lap}/${3} — ${world.getLapTimeText(world.player)}`);
    }
    if (events & EVENT_FINISH) {
      if (world.player.finished && world.player.position === 1) {
        screen = SCREEN_FINISHED;
        announce(`Victory! Time: ${world.getRaceTimeText()}`);
      } else if (world.player.finished) {
        screen = SCREEN_FINISHED;
        announce(`Finished ${world.player.position}${world.player.position===1?'st':world.player.position===2?'nd':world.player.position===3?'rd':'th'} — Time: ${world.getRaceTimeText()}`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    handleActions(actions);

    // Start race on Space/Click from title
    if (screen === SCREEN_TITLE && (actions & (ACTION_PAUSE | ACTION_RESTART)) === 0) {
      // Check for space/click via continuous input (Space not in continuous, use keydown)
      // Actually handled by the start key in input
    }

    // Also check for space key directly for title screen
    if (screen === SCREEN_TITLE && input.isKeyDown('Space')) {
      startRace();
    }

    if (screen === SCREEN_TITLE || screen === SCREEN_RACING) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_RACING)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    // Map game screens to renderer screens
    let renderScreen = SCREEN_TITLE;
    if (screen === SCREEN_RACING) renderScreen = SCREEN_RACING;
    else if (screen === SCREEN_PAUSED) renderScreen = SCREEN_PAUSED;
    else if (screen === SCREEN_FINISHED) renderScreen = SCREEN_FINISHED;

    renderer.draw(world, renderScreen);
  }

  // Pause when tab hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_RACING) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Apex Circuit. Press Space or Click to Start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
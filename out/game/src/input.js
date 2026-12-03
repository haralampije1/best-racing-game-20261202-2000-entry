// Keyboard and pointer input. Held keys give steering/accel/brake; one-shot presses are queued.
export const ACTION_PAUSE = 1;
export const ACTION_RESTART = 2;
export const ACTION_MENU = 4;

const ACCEL_KEYS = new Set(['ArrowUp', 'KeyW']);
const BRAKE_KEYS = new Set(['ArrowDown', 'KeyS']);
const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const RESTART_KEYS = new Set(['KeyR']);
const MENU_KEYS = new Set(['KeyM', 'Backspace']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (PAUSE_KEYS.has(event.code) && !event.repeat) actions |= ACTION_PAUSE;
    else if (RESTART_KEYS.has(event.code) && !event.repeat) actions |= ACTION_RESTART;
    else if (MENU_KEYS.has(event.code) && !event.repeat) actions |= ACTION_MENU;
    // Prevent default for game keys
    if (ACCEL_KEYS.has(event.code) || BRAKE_KEYS.has(event.code) ||
        LEFT_KEYS.has(event.code) || RIGHT_KEYS.has(event.code) ||
        PAUSE_KEYS.has(event.code)) {
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  // Release all keys on blur (tab hidden)
  window.addEventListener('blur', () => {
    keys.clear();
  });

  // Touch/mouse for mobile/pointer
  let touchActive = false;
  let touchX = 0;
  let touchY = 0;

  canvas.addEventListener('pointerdown', (event) => {
    touchActive = true;
    touchX = event.clientX;
    touchY = event.clientY;
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (touchActive) {
      touchX = event.clientX;
      touchY = event.clientY;
    }
  });

  canvas.addEventListener('pointerup', () => {
    touchActive = false;
  });

  canvas.addEventListener('pointerleave', () => {
    touchActive = false;
  });

  return {
    /** Current held keys as a set of key codes. */
    keys,
    /** Get continuous input state for physics. */
    getContinuousInput() {
      let accel = 0, brake = 0, steer = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) accel = 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) brake = 1;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;

      // Touch steering: left half = steer left, right half = steer right
      // Touch on bottom half = accel, top half = brake
      if (touchActive) {
        const rect = canvas.getBoundingClientRect();
        const relX = (touchX - rect.left) / rect.width;
        const relY = (touchY - rect.top) / rect.height;
        if (relY > 0.5) accel = 1;
        else brake = 1;
        if (relX < 0.4) steer -= 1;
        else if (relX > 0.6) steer += 1;
      }

      return { accel, brake, steer };
    },
    /** Take one-shot actions since last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Check if a specific key is held. */
    isKeyDown(code) {
      return keys.has(code);
    },
  };
}
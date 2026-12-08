// Keyboard and mouse state, read once a frame. No key repeats, no defaults:
// arrows and space are game keys, so the page never scrolls under them.
export const ACTION_SHOOT = 'shoot';
export const ACTION_PASS = 'pass';
export const ACTION_SPRINT = 'sprint';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  ' ': ACTION_SHOOT,
  x: ACTION_PASS,
  k: ACTION_PASS,
  Shift: ACTION_SPRINT,
  Enter: ACTION_CONFIRM,
  p: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  r: ACTION_RESTART,
  m: ACTION_MUTE,
};

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let pointer = null;
  let pointerClicked = false;

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    const key = keyOf(event);
    if (MOVE_KEYS[key] || KEY_ACTIONS[key]) event.preventDefault();
    if (!event.repeat) pressed.add(KEY_ACTIONS[key] ?? key);
    down.add(KEY_ACTIONS[key] ?? key);
  }

  function onKeyUp(event) {
    const key = keyOf(event);
    down.delete(KEY_ACTIONS[key] ?? key);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onMouseDown(event) {
    onMouseMove(event);
    pointerClicked = true;
    pressed.add(ACTION_SHOOT);
  }

  function onBlur() {
    down.clear();
    pressed.clear();
    pointerClicked = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Normalised move direction from WASD/arrows, {x, y} with length at most 1. */
    move() {
      let x = 0;
      let y = 0;
      for (const key of down) {
        const dir = MOVE_KEYS[key];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    held(action) {
      return down.has(action);
    },
    /** True only on the frame the key went down; consumed by endFrame(). */
    tapped(action) {
      return pressed.has(action);
    },
    pointer() {
      return pointer;
    },
    pointerClicked() {
      return pointerClicked;
    },
    endFrame() {
      pressed.clear();
      pointerClicked = false;
    },
  };
}

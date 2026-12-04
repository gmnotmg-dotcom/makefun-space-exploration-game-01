// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses (start,
// restart, pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Clicking the play area sets a navigation
// waypoint the ship steers toward; holding E works on whatever the ship is beside.

import { FIELD, HUD_H, LOG_W } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let scan = false;
  let actions = 0;
  let waypoint = null;

  /** Convert a pointer event to logical playfield coordinates. */
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (event.code === 'KeyE') scan = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (event.code === 'KeyE') scan = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    scan = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    // Clicks on the HUD or the log are not navigation: only the play area sets a course.
    if (p.y > HUD_H && p.x < FIELD.width - LOG_W) waypoint = { x: p.x, y: p.y };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Thrust axes from the held keys, -1..1 each. */
    keys() {
      return { ax: (right ? 1 : 0) - (left ? 1 : 0), ay: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    scanning() {
      return scan;
    },
    /** The waypoint the player last clicked, or null. */
    takeWaypoint() {
      const w = waypoint;
      waypoint = null;
      return w;
    },
    clearWaypoint() {
      waypoint = null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

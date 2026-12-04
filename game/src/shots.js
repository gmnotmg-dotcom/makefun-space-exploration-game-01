// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot: it flies to
// the next unscanned target, holds position beside it while E is held, and detours to the
// outpost to refuel when the tanks run low. So the frame is what a short game really looks
// like, and the same seed always gives the same frame. The steering helper is shared with
// main.js, which uses it for click-to-set-course.

import { FLARE_RADIUS, OUTPOST, REFUEL_ORE, STAR, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 32;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Thrust axes (-1..1) that steer the ship toward (tx, ty) at a speed that fits the distance. */
export function steerTo(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { ax: 0, ay: 0 };
  const want = Math.min(220, d * 1.8);
  const dvx = (dx / d) * want - ship.vx;
  const dvy = (dy / d) * want - ship.vy;
  // Close enough to the wanted velocity: coast, and save fuel.
  if (Math.hypot(dvx, dvy) < 14) return { ax: 0, ay: 0 };
  const clamp1 = (v) => Math.max(-1, Math.min(1, v / 60));
  return { ax: clamp1(dvx), ay: clamp1(dvy) };
}

/** Where a scannable target sits right now. */
function targetPos(world, target) {
  if (target.kind === 'planet') return world.planetPos(target.ref);
  if (target.kind === 'anomaly') return { x: target.ref.x, y: target.ref.y };
  if (target.kind === 'rock') return world.rockPos(target.ref);
  return { x: OUTPOST.x, y: OUTPOST.y };
}

/** One autopilot beat: work on whatever is beside the ship, else fly to the next target. */
function autopilotControl(world) {
  const state = world.state;
  // A flare is burning: get clear of the star first, scan nothing while it lasts.
  if (state.flare > 0) {
    const dx = state.ship.x - STAR.x;
    const dy = state.ship.y - STAR.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 260) {
      const steer = steerTo(state.ship, state.ship.x + (dx / d) * 180, state.ship.y + (dy / d) * 180);
      return { ax: steer.ax, ay: steer.ay, scan: false };
    }
  }
  const target = world.findTarget();
  if (target !== null) {
    const pos = targetPos(world, target);
    const steer = steerTo(state.ship, pos.x, pos.y);
    return { ax: steer.ax, ay: steer.ay, scan: true };
  }
  // Low on fuel and carrying ore: detour to the outpost before the next survey.
  if (state.fuel < 25 && state.ore >= REFUEL_ORE) {
    const steer = steerTo(state.ship, OUTPOST.x, OUTPOST.y);
    return { ax: steer.ax, ay: steer.ay, scan: false };
  }
  const next = world.nextTargetPos();
  if (next === null) return { ax: 0, ay: 0, scan: false };
  const steer = steerTo(state.ship, next.x, next.y);
  return { ax: steer.ax, ay: steer.ay, scan: false };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) world.step(SAMPLE, { ax: 0, ay: 0, scan: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / SAMPLE; index += 1) {
    if (world.step(SAMPLE, autopilotControl(world), false) & EVENT_OVER) break;
  }
  if (name === 'play' && world.state.surveyed < 2) {
    // Keep playing a little longer until at least two surveys are in the log, so the play
    // frame shows discoveries, resources and a log worth reading.
    for (let index = 0; index < 3600 && world.state.surveyed < 2; index += 1) {
      if (world.step(SAMPLE, autopilotControl(world), false) & EVENT_OVER) break;
    }
  }
  const over = world.state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}

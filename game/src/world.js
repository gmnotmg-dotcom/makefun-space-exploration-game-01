// The game's rules and state, with no drawing and no browser in it: the survey ship, the
// orbiting planets, the belt rocks, scanning, mining, fuel and hull, the discovery log, and
// the win (survey all eight targets) and lose (out of fuel, or hull gone) conditions. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the short discovery log.

import {
  ANOMALIES, BELT, FLARE_DPS, FLARE_RADIUS, OUTPOST, PLANETS, PLAY, REFUEL_FUEL, REFUEL_ORE,
  SCAN_REACH, SCAN_TIME, MINE_REACH, MINE_TIME, SHIP, STAR,
} from './config.js';

export const EVENT_SURVEY = 1;
export const EVENT_MINE = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_REFUEL = 16;
export const EVENT_FLARE = 32;

export const TOTAL_TARGETS = PLANETS.length + ANOMALIES.length;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const ship = { x: OUTPOST.x + 44, y: OUTPOST.y - 30, vx: 0, vy: 0, angle: -Math.PI / 2, invulnerable: 0 };
  const planets = PLANETS.map((def) => ({ def, angle: def.angle0, x: 0, y: 0, surveyed: false }));
  const anomalies = ANOMALIES.map((def) => ({ def, x: def.x, y: def.y, surveyed: false }));
  const rocks = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const a = (i / BELT.count) * Math.PI * 2 + random() * 0.3;
    rocks.push({ angle: a, orbit: BELT.orbit + (random() - 0.5) * 26, r: 5 + random() * 6, mined: false, x: 0, y: 0 });
  }
  // The starfield behind everything: fixed stars, drawn by the renderer.
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({ x: random() * PLAY.w, y: PLAY.y + random() * PLAY.h, r: random() * 1.4 + 0.4, tw: random() * Math.PI * 2 });
  }
  const state = {
    ship, planets, anomalies, rocks, stars,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax, data: 0, he3: 0, ore: 0, bio: 0,
    surveyed: 0, elapsed: 0, over: null, score: 0,
    log: [], flareIn: 24, flare: 0, scanLabel: '', scanProgress: 0, scanTarget: null,
    waypoint: null, thrusting: false,
  };

  function log(title, body) {
    state.log.unshift({ t: state.elapsed, title, body });
    if (state.log.length > 8) state.log.length = 8;
  }

  function reset() {
    ship.x = OUTPOST.x + 44;
    ship.y = OUTPOST.y - 30;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.invulnerable = 0;
    for (const p of planets) { p.angle = p.def.angle0; p.surveyed = false; }
    for (const a of anomalies) a.surveyed = false;
    for (const r of rocks) r.mined = false;
    state.fuel = SHIP.fuelMax;
    state.hull = SHIP.hullMax;
    state.data = 0;
    state.he3 = 0;
    state.ore = 0;
    state.bio = 0;
    state.surveyed = 0;
    state.elapsed = 0;
    state.over = null;
    state.score = 0;
    state.log.length = 0;
    state.flareIn = 24;
    state.flare = 0;
    state.scanLabel = '';
    state.scanProgress = 0;
    state.scanTarget = null;
    state.waypoint = null;
    state.thrusting = false;
    log('KESTREL-7 LAUNCHED', 'Survey the Vireo system: scan 6 planets and 2 anomalies. Watch fuel and hull.');
  }

  /** Where a planet is right now (its orbit moves every step). */
  function planetPos(p) {
    return { x: STAR.x + Math.cos(p.angle) * p.def.orbit, y: STAR.y + Math.sin(p.angle) * p.def.orbit };
  }

  function rockPos(r) {
    return { x: STAR.x + Math.cos(r.angle) * r.orbit, y: STAR.y + Math.sin(r.angle) * r.orbit };
  }

  /** The nearest thing the ship can work on right now, or null. */
  function findTarget() {
    let best = null;
    let bestD = Infinity;
    const consider = (d, target) => {
      if (d < bestD) { bestD = d; best = target; }
    };
    for (const p of planets) {
      if (p.surveyed) continue;
      const pos = planetPos(p);
      consider(dist(ship.x, ship.y, pos.x, pos.y) - p.def.r, { kind: 'planet', ref: p, reach: SCAN_REACH });
    }
    for (const a of anomalies) {
      if (a.surveyed) continue;
      consider(dist(ship.x, ship.y, a.x, a.y) - a.def.r, { kind: 'anomaly', ref: a, reach: SCAN_REACH });
    }
    for (const r of rocks) {
      if (r.mined) continue;
      const pos = rockPos(r);
      consider(dist(ship.x, ship.y, pos.x, pos.y) - r.r, { kind: 'rock', ref: r, reach: MINE_REACH });
    }
    if (state.fuel < 60 && state.ore >= REFUEL_ORE) {
      consider(dist(ship.x, ship.y, OUTPOST.x, OUTPOST.y) - OUTPOST.r, { kind: 'outpost', ref: null, reach: SCAN_REACH });
    }
    if (best === null || bestD > best.reach) return null;
    return best;
  }

  function finishSurvey(target) {
    if (target.kind === 'planet') {
      const p = target.ref;
      p.surveyed = true;
      state.surveyed += 1;
      state.data += p.def.data;
      if (p.def.res === 'ORE') state.ore += p.def.amount;
      else if (p.def.res === 'HE-3') state.he3 += p.def.amount;
      else if (p.def.res === 'BIO') state.bio += p.def.amount;
      if (p.def.refuel) state.fuel = SHIP.fuelMax;
      log(`${p.def.name} SURVEYED`, `${p.def.note} (+${p.def.amount} ${p.def.res}, +${p.def.data} DATA${p.def.refuel ? ', tanks full' : ''})`);
      return EVENT_SURVEY;
    }
    if (target.kind === 'anomaly') {
      const a = target.ref;
      a.surveyed = true;
      state.surveyed += 1;
      state.data += a.def.data;
      if (a.def.res === 'BIO') state.bio += a.def.amount;
      log(`${a.def.name} SURVEYED`, `${a.def.note} (+${a.def.data} DATA${a.def.amount ? `, +${a.def.amount} BIO` : ''})`);
      return EVENT_SURVEY;
    }
    return 0;
  }

  function scoreNow() {
    return state.data * 10 + state.he3 * 2 + state.ore * 2 + state.bio * 5
      + (state.over === 'win' ? 500 + Math.max(0, Math.floor(900 - state.elapsed)) : 0);
  }

  /**
   * One fixed step. `control` is { ax, ay, scan }: thrust axes -1..1 and whether E is held.
   * With `harmless` set (the title screen's backdrop) the ship drifts but nothing is spent,
   * scanned or lost.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;

    // Planets orbit; rocks drift; the flare cycle runs.
    for (const p of planets) p.angle += p.def.speed * dt;
    for (const r of rocks) r.angle += 0.006 * dt;
    if (state.flare > 0) {
      state.flare -= dt;
      if (state.flare <= 0) log('FLARE PASSED', 'Solar activity back to normal. The star is calm — for now.');
    } else {
      state.flareIn -= dt;
      if (state.flareIn <= 0) {
        state.flare = 4;
        state.flareIn = 30;
        log('SOLAR FLARE!', 'The star is flaring — keep clear of the inner system!');
        events |= EVENT_FLARE;
      }
    }

    // Thrust, drag, and the play-area walls.
    const ax = control.ax || 0;
    const ay = control.ay || 0;
    const thrusting = ax !== 0 || ay !== 0;
    state.thrusting = thrusting;
    if (thrusting && !harmless) {
      const len = Math.hypot(ax, ay) || 1;
      ship.vx += (ax / len) * SHIP.thrust * dt;
      ship.vy += (ay / len) * SHIP.thrust * dt;
      ship.angle = Math.atan2(ay, ax);
      state.fuel = Math.max(0, state.fuel - SHIP.thrustDrain * dt);
    } else if (!harmless) {
      state.fuel = Math.max(0, state.fuel - SHIP.idleDrain * dt);
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < PLAY.x + SHIP.radius) { ship.x = PLAY.x + SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > PLAY.x + PLAY.w - SHIP.radius) { ship.x = PLAY.x + PLAY.w - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < PLAY.y + SHIP.radius) { ship.y = PLAY.y + SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > PLAY.y + PLAY.h - SHIP.radius) { ship.y = PLAY.y + PLAY.h - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (ship.invulnerable > 0) ship.invulnerable -= dt;

    if (!harmless) {
      // Scanning / mining / refuelling: hold E beside a target to work on it.
      const target = findTarget();
      if (control.scan && target !== null) {
        state.scanTarget = target;
        const need = target.kind === 'rock' ? MINE_TIME : SCAN_TIME;
        state.scanProgress += dt / need;
        state.scanLabel = target.kind === 'planet' ? `SCANNING ${target.ref.def.name}…`
          : target.kind === 'anomaly' ? `SCANNING ${target.ref.def.name}…`
          : target.kind === 'rock' ? 'MINING ASTEROID…'
          : 'REFUELLING…';
        if (state.scanProgress >= 1) {
          state.scanProgress = 0;
          state.scanTarget = null;
          if (target.kind === 'rock') {
            target.ref.mined = true;
            state.ore += BELT.ore;
            log('ASTEROID MINED', `+${BELT.ore} ORE from the belt.`);
            events |= EVENT_MINE;
          } else if (target.kind === 'outpost') {
            state.ore -= REFUEL_ORE;
            state.fuel = Math.min(SHIP.fuelMax, state.fuel + REFUEL_FUEL);
            log('REFUELLED', `-${REFUEL_ORE} ORE, +${REFUEL_FUEL} FUEL at Outpost Kestrel.`);
            events |= EVENT_REFUEL;
          } else {
            events |= finishSurvey(target);
          }
        }
      } else {
        state.scanProgress = Math.max(0, state.scanProgress - dt * 2);
        if (state.scanProgress === 0) { state.scanTarget = null; state.scanLabel = ''; }
      }

      // Rock collisions.
      for (const r of rocks) {
        if (r.mined || ship.invulnerable > 0) continue;
        const pos = rockPos(r);
        const d = dist(ship.x, ship.y, pos.x, pos.y);
        if (d < SHIP.radius + r.r) {
          state.hull = Math.max(0, state.hull - 6);
          ship.invulnerable = 1.5;
          const push = Math.max(1, d);
          ship.vx += ((ship.x - pos.x) / push) * 140;
          ship.vy += ((ship.y - pos.y) / push) * 140;
          log('HULL HIT', 'Clipped an asteroid. -6 HULL.');
          events |= EVENT_HIT;
        }
      }

      // The star burns: worse while a flare runs.
      const flareRadius = state.flare > 0 ? FLARE_RADIUS + 40 : FLARE_RADIUS;
      const flareDps = state.flare > 0 ? FLARE_DPS * 2 : FLARE_DPS;
      const starD = dist(ship.x, ship.y, STAR.x, STAR.y) - STAR.r;
      if (starD < flareRadius) {
        state.hull = Math.max(0, state.hull - flareDps * dt);
      }

      // Win and lose.
      if (state.surveyed >= TOTAL_TARGETS) {
        state.over = 'win';
        state.score = scoreNow();
        log('SURVEY COMPLETE', 'All eight targets charted. The Vireo system is mapped!');
        events |= EVENT_OVER;
      } else if (state.fuel <= 0) {
        state.over = 'fuel';
        state.score = scoreNow();
        log('OUT OF FUEL', 'Kestrel-7 drifts, silent, among the stars.');
        events |= EVENT_OVER;
      } else if (state.hull <= 0) {
        state.over = 'hull';
        state.score = scoreNow();
        log('HULL LOST', 'Kestrel-7 broke apart in the dark.');
        events |= EVENT_OVER;
      }
    }

    return events;
  }

  /** The next unscanned target's position, for the autopilot and the hint arrow. */
  function nextTargetPos() {
    for (const p of planets) {
      if (!p.surveyed) return planetPos(p);
    }
    for (const a of anomalies) {
      if (!a.surveyed) return { x: a.x, y: a.y };
    }
    return null;
  }

  reset();
  return { state, reset, step, planetPos, rockPos, findTarget, nextTargetPos };
}

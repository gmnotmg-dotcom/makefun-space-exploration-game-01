// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and game over. Clicking the play area
// sets a waypoint the ship steers toward until the player thrusts by hand.
//
// ?seed=N fixes the system layout. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_MINE, EVENT_OVER, EVENT_REFUEL, EVENT_SURVEY } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot, steerTo } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** Tiny synthesized sounds: no audio files, just an oscillator. Silent until the first gesture. */
let audio = null;
function beep(freq, seconds, type, when) {
  try {
    if (audio === null) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const t0 = audio.currentTime + (when || 0);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + seconds);
  } catch {
    // No audio device, or audio is blocked: the game plays on silently.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let waypoint = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    waypoint = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey the Vireo system: six planets and two anomalies.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(world.state.over === 'win'
      ? `Survey complete. Score ${world.state.score}.`
      : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  /** The thrust for this frame: keys first, else the clicked waypoint. */
  function control() {
    const keys = input.keys();
    if (keys.ax !== 0 || keys.ay !== 0) {
      waypoint = null;
      return { ax: keys.ax, ay: keys.ay, scan: input.scanning() };
    }
    const clicked = input.takeWaypoint();
    if (clicked !== null) waypoint = clicked;
    if (waypoint !== null) {
      const steer = steerTo(world.state.ship, waypoint.x, waypoint.y);
      if (steer.ax === 0 && steer.ay === 0) waypoint = null;
      return { ax: steer.ax, ay: steer.ay, scan: input.scanning() };
    }
    return { ax: 0, ay: 0, scan: input.scanning() };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { ax: 0, ay: 0, scan: false }, true);
      return;
    }
    const events = world.step(STEP, control(), false);
    if (events & EVENT_SURVEY) {
      beep(660, 0.18, 'sine', 0);
      beep(990, 0.25, 'sine', 0.12);
      announce(`Surveyed. ${world.state.surveyed} of 8 targets charted.`);
    }
    if (events & EVENT_MINE) beep(440, 0.12, 'triangle', 0);
    if (events & EVENT_REFUEL) beep(520, 0.15, 'sine', 0);
    if (events & EVENT_HIT) {
      beep(140, 0.25, 'sawtooth', 0);
      announce(`Hull hit. ${Math.ceil(world.state.hull)} hull left.`);
    }
    if (events & EVENT_OVER) {
      beep(330, 0.4, 'sine', 0);
      beep(220, 0.6, 'sine', 0.25);
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

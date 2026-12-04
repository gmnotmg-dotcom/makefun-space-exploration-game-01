// Every tuning number, colour and world definition in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. The top bar is the HUD, the right column is the discovery log; the star system
// itself lives in the rectangle between them, centred on the star.

export const FIELD = { width: 1280, height: 720 };
export const HUD_H = 52;
export const LOG_W = 252;
export const PLAY = { x: 0, y: HUD_H, w: FIELD.width - LOG_W, h: FIELD.height - HUD_H };
export const STAR = { x: 512, y: 392, r: 34 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 11,
  thrust: 300,
  maxSpeed: 270,
  drag: 0.55,
  fuelMax: 100,
  thrustDrain: 3,
  idleDrain: 0.25,
  hullMax: 100,
};

/** Seconds holding E beside a target to finish its survey, and beside a rock to mine it. */
export const SCAN_TIME = 2.2;
export const MINE_TIME = 1.1;
/** How close the ship must be to scan a body (past its own radius) or mine a rock. */
export const SCAN_REACH = 62;
export const MINE_REACH = 34;
/** Inside this distance of the star's edge the hull burns (planets orbit outside it). */
export const FLARE_RADIUS = 30;
export const FLARE_DPS = 6;
/** Refuelling at the outpost: ore spent per fuel gained. */
export const REFUEL_ORE = 5;
export const REFUEL_FUEL = 40;

/** The six planets of the Vireo system, in orbit order. angle0 is the starting angle (radians),
 *  speed the angular speed (radians per second). reward is what a finished survey yields. */
export const PLANETS = [
  { id: 'cinder', name: 'CINDER', orbit: 92, r: 15, speed: 0.055, angle0: 0.6, color: '#e07840', ring: false,
    res: 'ORE', amount: 8, data: 10,
    note: 'Scorched basalt plains, rich in surface ore. Old lava tubes run under the crust.' },
  { id: 'tethys', name: 'TETHYS', orbit: 138, r: 24, speed: 0.038, angle0: 2.4, color: '#e8b45a', ring: true,
    res: 'HE-3', amount: 12, data: 10, refuel: true,
    note: 'Band of helium-3 clouds. Scooping here tops the tanks right up.' },
  { id: 'mirell', name: 'MIRELL', orbit: 182, r: 18, speed: 0.028, angle0: 4.2, color: '#4fa8e0', ring: false,
    res: 'BIO', amount: 6, data: 15,
    note: 'A world ocean. Plankton blooms glow at night — first life found in Vireo.' },
  { id: 'karg', name: 'KARG', orbit: 226, r: 16, speed: 0.021, angle0: 1.2, color: '#c98a4b', ring: false,
    res: 'ORE', amount: 6, data: 10,
    note: 'Dune seas and buried ruins. Something built here long ago.' },
  { id: 'fenrir', name: 'FENRIR', orbit: 268, r: 17, speed: 0.016, angle0: 5.3, color: '#bcd8ee', ring: false,
    res: 'BIO', amount: 4, data: 15,
    note: 'Ice fields hide warm vents. Microbes thrive under the frozen crust.' },
  { id: 'halo', name: 'HALO', orbit: 306, r: 20, speed: 0.012, angle0: 3.1, color: '#9a7fd0', ring: true,
    res: 'HE-3', amount: 8, data: 15,
    note: 'A ringed giant. Its shepherd moons herd ice and gas into neat bands.' },
];

/** The two anomalies: fixed points of interest worth a survey each. */
export const ANOMALIES = [
  { id: 'meridian', name: 'DERELICT "MERIDIAN"', kind: 'derelict', x: 168, y: 150, r: 13,
    res: 'DATA', amount: 0, data: 25,
    note: 'A silent survey ship, adrift for decades. Her logs name a ninth world that is not here.' },
  { id: 'longtail', name: 'COMET LONGTAIL', kind: 'comet', x: 905, y: 150, r: 11,
    res: 'BIO', amount: 3, data: 20,
    note: 'A dirty snowball from beyond the system. Its tail carries organic compounds.' },
];

/** The outpost: home base. Hold E beside it to trade ore for fuel. */
export const OUTPOST = { name: 'OUTPOST KESTREL', x: 116, y: 648, r: 14 };

/** The asteroid belt: rocks drift slowly around this ring and can be mined for ore. */
export const BELT = { orbit: 246, count: 16, ore: 3 };

export const PALETTE = {
  backdrop: '#05070f',
  panel: '#0d1322',
  panelEdge: '#26314d',
  text: '#e8edf5',
  muted: '#8b96ad',
  dim: '#5a6478',
  fuel: '#5ec8f2',
  hull: '#7ddc8a',
  data: '#f2c94c',
  he3: '#e8b45a',
  ore: '#e07840',
  bio: '#7ddc8a',
  danger: '#e5534b',
  accent: '#8fb8ff',
  waypoint: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-survey.best';

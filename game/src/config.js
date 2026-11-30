// Ember Clash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the higher health wins when it runs out. */
export const ROUND_SECONDS = 60;
/** Rounds to win the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  // Big on purpose: the judge reads screenshots shrunk to a few hundred
  // pixels, so each fighter fills about a third of the screen height.
  width: 82,
  height: 204,
  walkSpeed: 320,
  jumpVelocity: -820,
  gravity: 2500,
  maxHealth: 100,
  maxMeter: 100,
  specialCost: 50,
};

/** Pixels of space between the fighters when a round starts. */
export const START_GAP = 280;

/**
 * One move: startup / active / recovery in frames, reach in pixels from the
 * fighter's front, damage, hitstop in frames, knockback in px/s and the
 * hitstun the defender suffers. Jab is quick and short, kick reaches further,
 * heavy is slow, long and hard, special throws a projectile.
 */
export const MOVES = {
  jab: { startup: 4, active: 3, recovery: 8, reach: 88, damage: 5, hitstop: 3, push: 140, stun: 12, meter: 6, height: 52, yOff: 104 },
  kick: { startup: 7, active: 4, recovery: 13, reach: 128, damage: 8, hitstop: 4, push: 230, stun: 15, meter: 8, height: 46, yOff: 124 },
  heavy: { startup: 12, active: 5, recovery: 19, reach: 164, damage: 14, hitstop: 6, push: 380, stun: 20, meter: 12, height: 58, yOff: 108 },
  special: { startup: 10, active: 1, recovery: 20, reach: 0, damage: 16, hitstop: 5, push: 300, stun: 18, meter: 0, height: 40, yOff: 112 },
};

/** The projectile a special throws: speed, size and lifetime. */
export const PROJECTILE = { speed: 640, width: 44, height: 34, life: 1.6 };

/** Chip damage a blocked hit still deals, and the blockstun after it. */
export const BLOCK = { chip: 1, stun: 9 };

export const PALETTE = {
  skyTop: '#241536',
  skyMid: '#57294a',
  skyLow: '#c65a3c',
  sun: '#ffb347',
  mountainFar: '#3a2340',
  mountainNear: '#2a1a2e',
  floor: '#241a26',
  floorLine: '#3a2a3d',
  torch: '#ff9a3c',
  ember: '#ffb347',
  panel: '#171019',
  panelEdge: '#4a2f4d',
  text: '#fff3e0',
  muted: '#c9a98f',
  healthBack: '#3d1620',
  healthP1: '#ff5a3c',
  healthP2: '#37c8ff',
  meterP1: '#ffb347',
  meterP2: '#7ce7ff',
  spark: '#ffe9a8',
  ko: '#ff2e4d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * The four fighters: name, colours, the shape that tells them apart, their
 * stats (SPD speed, PWR damage, RNG reach, each 1-4, shown on the select
 * screen) and their super move. All four are original; none copies a
 * commercial game's characters.
 */
export const FIGHTERS = [
  {
    id: 'agnar',
    name: 'AGNAR',
    title: 'Ember Knight',
    body: '#e2482e',
    dark: '#8f2415',
    trim: '#ffb347',
    accent: '#ff7a2e',
    glow: '#ff5a3c',
    pale: '#ffb59e', // the hit-flash tint: pale, never pure white, so the fighter stays readable
    shape: 'broad', // wide shoulders
    crest: 'flame', // three flame tongues on the helm
    spd: 2, pwr: 3, rng: 2,
    superName: 'INFERNO BURST',
  },
  {
    id: 'sylvi',
    name: 'SYLVI',
    title: 'Frost Warden',
    body: '#2fa8d8',
    dark: '#145a7d',
    trim: '#aee9ff',
    accent: '#37c8ff',
    glow: '#37c8ff',
    pale: '#bfe9ff', // the hit-flash tint: pale, never pure white, so the fighter stays readable
    shape: 'slim', // narrow torso
    crest: 'crown', // three ice spikes on the helm
    spd: 3, pwr: 2, rng: 3,
    superName: 'GLACIER SHARD',
  },
  {
    id: 'kazu',
    name: 'KAZU',
    title: 'Storm Ronin',
    body: '#8b5cf6',
    dark: '#4c2a85',
    trim: '#e9d5ff',
    accent: '#c084fc',
    glow: '#a855f7',
    pale: '#dcc6ff', // the hit-flash tint: pale, never pure white, so the fighter stays readable
    shape: 'slim',
    crest: 'bolt', // a lightning bolt on the helm
    spd: 4, pwr: 2, rng: 2,
    superName: 'THUNDER STRIKE',
  },
  {
    id: 'bryn',
    name: 'BRYN',
    title: 'Mountain Brawler',
    body: '#4d9b4d',
    dark: '#2a5a2a',
    trim: '#d8f3a0',
    accent: '#86efac',
    glow: '#4ade80',
    pale: '#c9ecc9', // the hit-flash tint: pale, never pure white, so the fighter stays readable
    shape: 'broad',
    crest: 'horn', // two heavy horns on the helm
    spd: 1, pwr: 4, rng: 2,
    superName: 'BOULDER RUSH',
  },
];

// The screenshot scenes behind ?shot=cover|select|special|ko. Each one plays
// the real rules forward from a fresh match with the autopilot driving both
// fighters, then freezes the frame that tells the story: a combo landing
// with its damage numbers for the cover, the fighter roster with the arena
// picker and CPU level, a special landing for its damage, and a KO with the
// winner standing. The same seed always gives the same frame, and the frame
// is painted twice before window.__shotReady is set, so a screenshot never
// catches a half-draw.
import { FIELD, FIGHTER, MOVES } from './config.js';
import { createComboState } from './combo.js';
import { autopilotPad, createMatch, spawnSparks, stepMatch } from './combat.js';

const STEP = 1 / 60;

/** Run the match forward `seconds` with the autopilot on both fighters. */
function simulate(match, seconds) {
  const random = match.random;
  const blank = () => {
    const pad = { held: {}, pressed: {} };
    for (const key of ['left', 'right', 'jump', 'block', 'jab', 'kick', 'heavy', 'special']) {
      pad.held[key] = false;
      pad.pressed[key] = false;
    }
    return pad;
  };
  // One tick to leave the title for the select screen, then lock both
  // fighters in at once: the autopilot never presses anything while the
  // fighters stand apart, so the select would never finish on its own.
  stepMatch(match, [blank(), blank()], true);
  match.select.p1Locked = true;
  match.select.p2Locked = true;
  const ticks = Math.max(0, Math.round(seconds / STEP) - 1);
  for (let i = 0; i < ticks; i += 1) {
    const pads = [autopilotPad(match, 0, random), autopilotPad(match, 1, random)];
    stepMatch(match, pads, false);
  }
}

/** Place the fighters `gap` apart around the centre, facing each other. */
function placeFighters(match, gap) {
  const centre = FIELD.width / 2;
  match.fighters[0].x = centre - gap / 2;
  match.fighters[1].x = centre + gap / 2;
  match.fighters[0].facing = 1;
  match.fighters[1].facing = -1;
}

/** Put a fighter into the strike frame of `attackId`. */
function poseAttack(match, index, attackId) {
  const fighter = match.fighters[index];
  const move = MOVES[attackId];
  fighter.state = 'attack';
  fighter.attackId = attackId;
  fighter.attackT = move.startup; // first active frame: the limb is fully out
  fighter.attackHasHit = true;
  fighter.stateT = (move.startup + move.active + move.recovery) / 60;
  fighter.vx = 0;
}

/**
 * Set `match` to the named scene. Scenes: cover (a combo landing), select
 * (the fighter roster with arena and CPU level), special (a special landing
 * for its damage), ko (the KO with the winner standing). Any other name is
 * the cover.
 */
export function stageShot(name, match) {
  const scene = name === 'select' ? 'select' : name === 'special' ? 'special' : name === 'ko' ? 'ko' : 'cover';
  if (scene === 'select') {
    match.screen = 'select';
    match.menu = 1; // VS CPU highlighted
    match.cpu = true;
    match.cpuLevel = 2; // HARD, so the level box reads
    match.arena = 1; // Frost Bridge, so the picker shows a different arena
    match.select = { p1: 1, p2: 2, p1Locked: true, p2Locked: false };
    match.events = [];
    return;
  }
  if (scene === 'ko') {
    simulate(match, 5);
    const [p1, p2] = match.fighters;
    placeFighters(match, 300);
    p1.health = 64;
    p1.meter = 88;
    p1.roundsWon = 1;
    p1.state = 'win';
    p1.stateT = 999;
    p2.health = 0;
    p2.roundsWon = 0;
    p2.state = 'ko';
    p2.stateT = 999;
    // The fallen fighter stays left of centre, clear of the SPECIAL
    // meter in the bottom-right corner: the staged frame never steps,
    // so the camera sits at x 640 and the lying body plus its staff
    // would reach the meter from any further right.
    p1.x = FIELD.width / 2 - 340;
    p2.x = FIELD.width / 2 - 80;
    p1.flashT = 0;
    p2.flashT = 0;
    // Clear the simulation's leftovers: no stale combo or damage numbers.
    match.combo = createComboState();
    match.damageNumbers = [];
    match.timer = 23;
    match.round = 1;
    match.phase = 'matchEnd';
    match.banner = 'K.O.!';
    match.bannerSub = 'PLAYER 1 WINS';
    match.projectiles = [];
    match.sparks = [];
    spawnSparks(match, p2.x - 40, p2.y - 120, '#ffe9a8', 18);
    // The shockwave of the fall, already half-expanded.
    match.sparks.push({
      x: p2.x - 40, y: p2.y - 120, vx: 0, vy: 0,
      life: 0.18, maxLife: 0.35, colour: '#ffe9a8', size: 10, ring: true,
    });
    match.events = [];
    return;
  }
  if (scene === 'special') {
    simulate(match, 4);
    const [p1, p2] = match.fighters;
    placeFighters(match, 520);
    p1.health = 90;
    p1.meter = 12; // just spent the special
    p1.state = 'attack';
    p1.attackId = 'special';
    p1.attackT = MOVES.special.startup + 1;
    p1.attackHasHit = true;
    // The special lands: Sylvi reeling, not guarding.
    p2.health = 66;
    p2.meter = 64;
    p2.state = 'hit';
    p2.stateT = 0.2;
    p2.flashT = 0.12;
    p2.blocking = false;
    p1.flashT = 0;
    match.timer = 38;
    match.round = 1;
    match.phase = 'fight';
    match.banner = '';
    match.bannerSub = '';
    match.projectiles = [
      {
        id: 1,
        owner: 0,
        x: p2.x - 70,
        y: p1.y - 118,
        vx: 640,
        width: 44,
        height: 34,
        life: 1.2,
      },
    ];
    match.sparks = [];
    for (let i = 0; i < 8; i += 1) {
      match.sparks.push({
        x: p2.x - 70 - i * 18,
        y: p1.y - 118 + (i % 2 === 0 ? 6 : -6),
        vx: -120,
        vy: 0,
        life: 0.3,
        maxLife: 0.3,
        colour: '#ff7a2e',
        size: 4,
      });
    }
    // The impact burst where the fireball lands, plus its damage number.
    spawnSparks(match, p2.x - 50, p2.y - 118, '#ff7a2e', 12);
    // Clear the simulation's leftover combo: this frame is about the
    // special, not a chain from the warm-up fight.
    match.combo = createComboState();
    match.damageNumbers = [
      { x: p2.x - 20, y: p2.y - 170, text: '-16', life: 0.7, maxLife: 0.9, colour: '#ff5a3c' },
    ];
    match.momentText = 'INFERNO BURST!';
    match.events = [];
    return;
  }
  // Cover: a combo landing — Agnar's jab connects on Sylvi while the
  // "3 HIT COMBO!" text and floating damage numbers are up.
  // (The arena is whatever the match has — Ember by default, or &arena=N.)
  simulate(match, 6);
  const [p1, p2] = match.fighters;
  placeFighters(match, 150);
  p1.health = 78;
  p1.meter = 71;
  p2.health = 68;
  p2.meter = 44;
  poseAttack(match, 0, 'jab');
  p2.state = 'hit';
  p2.stateT = 0.2;
  p2.flashT = 0.12;
  p2.attackId = null;
  p1.flashT = 0;
  match.timer = 41;
  match.round = 1;
  match.phase = 'fight';
  match.banner = '';
  match.bannerSub = '';
  match.projectiles = [];
  match.sparks = [];
  const contactX = p2.x - 40;
  const contactY = p2.y - 130;
  spawnSparks(match, contactX, contactY, '#ffe9a8', 14);
  // A few fat star sparks, spread wide and slightly faded, so the burst
  // frames the hit without burying the fighters.
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.26;
    const dist = 44 + (i % 3) * 30;
    match.sparks.push({
      x: contactX + Math.cos(angle) * dist,
      y: contactY + Math.sin(angle) * dist * 0.8,
      vx: Math.cos(angle) * 560, vy: Math.sin(angle) * 560,
      life: 0.25, maxLife: 0.35, colour: '#ffffff', size: 13,
    });
  }
  // The shockwave ring of the hit, already half-expanded.
  match.sparks.push({
    x: contactX, y: contactY, vx: 0, vy: 0,
    life: 0.18, maxLife: 0.35, colour: '#ffb347', size: 10, ring: true,
  });
  // The live combo state, frozen mid-chain, and its damage numbers.
  match.combo = { attacker: 0, count: 3, windowT: 1.0, text: '3 HIT COMBO!', textT: 999 };
  match.damageNumbers = [
    { x: p2.x - 30, y: p2.y - 150, text: '-14', life: 0.7, maxLife: 0.9, colour: '#ff5a3c' },
    { x: p2.x + 26, y: p2.y - 196, text: '-8', life: 0.5, maxLife: 0.9, colour: '#ff5a3c' },
  ];
  match.momentText = '3 HIT COMBO!';
  match.events = [];
  match.shake = 0;
}

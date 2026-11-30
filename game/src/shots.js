// The screenshot scenes behind ?shot=cover|select|special|ko. Each one plays
// the real rules forward from a fresh match with the autopilot driving both
// fighters, then freezes the frame that tells the story: a kick landing with
// a big spark for the cover, the fighter roster, a fireball mid-flight
// against a guard, and a KO with the winner standing. The same seed always
// gives the same frame, and the frame is painted twice before
// window.__shotReady is set, so a screenshot never catches a half-draw.
import { FIELD, FIGHTER, MOVES } from './config.js';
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
 * Set `match` to the named scene. Scenes: cover (a kick landing), select
 * (the fighter roster), special (a fireball against a guard), ko (the KO
 * with the winner standing). Any other name is the cover.
 */
export function stageShot(name, match) {
  const scene = name === 'select' ? 'select' : name === 'special' ? 'special' : name === 'ko' ? 'ko' : 'cover';
  if (scene === 'select') {
    match.screen = 'select';
    match.menu = 0;
    match.select = { p1: 1, p2: 2, p1Locked: true, p2Locked: false };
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
    p2.x = FIELD.width / 2 + 150;
    p1.flashT = 0;
    p2.flashT = 0;
    match.timer = 23;
    match.round = 1;
    match.phase = 'matchEnd';
    match.banner = 'K.O.!';
    match.bannerSub = 'PLAYER 1 WINS';
    match.projectiles = [];
    match.sparks = [];
    spawnSparks(match, p2.x - 40, p2.y - 120, '#ffe9a8', 10);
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
    p2.health = 82;
    p2.meter = 64;
    p2.state = 'block';
    p2.blocking = true;
    p2.facing = -1;
    p1.flashT = 0;
    p2.flashT = 0;
    match.timer = 38;
    match.round = 1;
    match.phase = 'fight';
    match.banner = '';
    match.bannerSub = '';
    match.projectiles = [
      {
        id: 1,
        owner: 0,
        x: FIELD.width / 2 + 40,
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
        x: FIELD.width / 2 + 40 - i * 18,
        y: p1.y - 118 + (i % 2 === 0 ? 6 : -6),
        vx: -120,
        vy: 0,
        life: 0.3,
        maxLife: 0.3,
        colour: '#ff7a2e',
        size: 4,
      });
    }
    return;
  }
  // Cover: a kick landing, spark burst at the contact point.
  simulate(match, 6);
  const [p1, p2] = match.fighters;
  placeFighters(match, 150);
  p1.health = 78;
  p1.meter = 71;
  p2.health = 86;
  p2.meter = 44;
  poseAttack(match, 0, 'kick');
  p2.state = 'hit';
  p2.stateT = 0.2;
  p2.flashT = 0.06; // brief pale flash: the hit reads, the fighter stays blue
  p1.flashT = 0;
  p2.vx = 0;
  match.timer = 47;
  match.round = 1;
  match.phase = 'fight';
  match.banner = '';
  match.bannerSub = '';
  match.projectiles = [];
  match.sparks = [];
  const contactX = p1.x + FIGHTER.width / 2 + 118;
  spawnSparks(match, contactX, p1.y - 130, '#ffe9a8', 26);
  // A few fat sparks on top of the burst, so the impact reads at small size.
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    match.sparks.push({
      x: contactX, y: p1.y - 130,
      vx: Math.cos(angle) * 500, vy: Math.sin(angle) * 500,
      life: 0.3, maxLife: 0.3, colour: '#ffffff', size: 16,
    });
  }
  match.shake = 0;
}

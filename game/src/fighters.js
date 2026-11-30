// The two fighters: what one is, how it stands, and how it changes state.
// A fighter is a plain object the match steps every frame: position and
// velocity, which way it faces, health and meter, and a state with a timer
// (idle, walk, jump, attack, block, hit, ko, win). Attacks are named moves
// from moves.js; this file only owns the body that performs them.
import { FIELD, FIGHTER, FIGHTERS, MOVES } from './config.js';

/** States a fighter can be in. An attack, a hit or a KO locks the fighter until its timer ends. */
export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** Make one fighter from the roster in config.js, standing at x, facing `facing`. */
export function createFighter(rosterIndex, x, facing) {
  const roster = FIGHTERS[rosterIndex];
  return {
    roster,
    index: rosterIndex,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    health: FIGHTER.maxHealth,
    meter: 0,
    roundsWon: 0,
    // Stat multipliers from the roster's SPD / PWR / RNG (each 1-4).
    speedMul: 0.85 + roster.spd * 0.1,
    powerMul: 0.8 + roster.pwr * 0.1,
    rangeMul: 0.85 + roster.rng * 0.1,
    state: STATE_IDLE,
    stateT: 0, // seconds left in this state
    attackId: null,
    attackT: 0, // frames spent in the current attack
    attackHasHit: false,
    onGround: true,
    blocking: false,
    walkPhase: 0, // walk-cycle animation clock
    flashT: 0, // white hit-flash timer
    dashT: 0, // frames left in a dash burst
    dashDir: 0, // dash direction while bursting
    dashCooldown: 0, // ticks before the next dash can start
    dashLastDir: 0, // direction of the last direction tap
    dashLastTick: -999, // match tick of that tap
  };
}

/** The fighter's body box in field coordinates (x is its centre). */
export function bodyBox(fighter) {
  const crouching = fighter.state === STATE_BLOCK || fighter.state === STATE_KO;
  const height = fighter.state === STATE_KO ? 46 : crouching ? FIGHTER.height * 0.72 : FIGHTER.height;
  return {
    x: fighter.x - FIGHTER.width / 2,
    y: fighter.y - height,
    width: FIGHTER.width,
    height,
  };
}

/** True while the fighter cannot act (attacking, reeling, down). */
export function isBusy(fighter) {
  return (
    fighter.state === STATE_ATTACK ||
    fighter.state === STATE_HIT ||
    fighter.state === STATE_KO ||
    fighter.state === STATE_WIN
  );
}

/** True while the fighter is holding a guard that faces the attacker. */
export function isBlocking(fighter, attacker) {
  if (!fighter.blocking || fighter.state === STATE_KO) return false;
  const towardAttacker = Math.sign(attacker.x - fighter.x) || 1;
  return fighter.facing === towardAttacker;
}

/** Start a move: the state machine runs it in combat.js. */
export function startAttack(fighter, attackId) {
  const move = MOVES[attackId];
  fighter.state = STATE_ATTACK;
  fighter.attackId = attackId;
  fighter.attackT = 0;
  fighter.attackHasHit = false;
  fighter.stateT = (move.startup + move.active + move.recovery) / 60;
  fighter.vx = 0;
  if (attackId === 'special') fighter.meter -= FIGHTER.specialCost;
}

/** The attack's current phase from its frame counter: windup, strike or recover. */
export function attackPhase(fighter) {
  const move = MOVES[fighter.attackId];
  if (fighter.attackT < move.startup) return 'windup';
  if (fighter.attackT < move.startup + move.active) return 'strike';
  return 'recover';
}

/** The attack's hit box while it strikes, or null outside the active frames. */
export function attackBox(fighter) {
  if (fighter.state !== STATE_ATTACK || fighter.attackId === null) return null;
  if (attackPhase(fighter) !== 'strike') return null;
  const move = MOVES[fighter.attackId];
  const front = fighter.x + (fighter.facing * FIGHTER.width) / 2;
  const reach = move.reach * fighter.rangeMul;
  return {
    x: fighter.facing === 1 ? front : front - reach,
    y: fighter.y - move.yOff - move.height,
    width: reach,
    height: move.height,
  };
}

/** Put a fighter down after a KO, or raise the winner's arms. */
export function setKnockedOut(fighter) {
  fighter.state = STATE_KO;
  fighter.stateT = 999;
  fighter.vx = 0;
  fighter.vy = 0;
}

export function setWinner(fighter) {
  fighter.state = STATE_WIN;
  fighter.stateT = 999;
  fighter.vx = 0;
}

/** Back to the start of a round: health, meter stays, position reset. */
export function resetForRound(fighter, x, facing) {
  fighter.x = x;
  fighter.y = FIELD.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.health = FIGHTER.maxHealth;
  fighter.state = STATE_IDLE;
  fighter.stateT = 0;
  fighter.attackId = null;
  fighter.attackT = 0;
  fighter.attackHasHit = false;
  fighter.onGround = true;
  fighter.blocking = false;
  fighter.flashT = 0;
  fighter.dashT = 0;
  fighter.dashDir = 0;
  fighter.dashCooldown = 0;
  fighter.dashLastDir = 0;
  fighter.dashLastTick = -999;
}

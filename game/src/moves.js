// The moves themselves: what each attack is, when it can start, and what a
// hit does. Combat asks this file three questions — can the fighter start
// this move now, did the attack touch the other fighter, and what does a hit
// cost the defender — so the feel of every move (fast jab, long kick, heavy
// punish, fireball special) lives here in one place.
import { BLOCK, FIGHTER, MOVES, PROJECTILE } from './config.js';
import { attackBox, bodyBox, isBlocking } from './fighters.js';

/** Every move a fighter can throw, in the order the help text lists them. */
export const MOVE_IDS = ['jab', 'kick', 'heavy', 'special'];

/** True when the fighter may start `attackId` right now. */
export function canStartMove(fighter, attackId) {
  if (fighter.state === 'ko' || fighter.state === 'win' || fighter.state === 'hit') return false;
  if (fighter.state === 'attack') return false;
  if (!fighter.onGround) return false;
  if (attackId === 'special' && fighter.meter < FIGHTER.specialCost) return false;
  return true;
}

/** The first attack the pad asks for, or null when it asks for none it can do. */
export function pickMove(fighter, pad) {
  if (pad.pressed.special && canStartMove(fighter, 'special')) return 'special';
  if (pad.pressed.heavy && canStartMove(fighter, 'heavy')) return 'heavy';
  if (pad.pressed.kick && canStartMove(fighter, 'kick')) return 'kick';
  if (pad.pressed.jab && canStartMove(fighter, 'jab')) return 'jab';
  return null;
}

/** Do two boxes overlap? The one test every hit uses. */
export function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * Resolve one attack that is striking now against the defender.
 * Returns null when it misses, otherwise the hit: whether the defender
 * blocked, the damage, the hitstop and the point of contact.
 */
export function resolveAttackHit(attacker, defender) {
  const box = attackBox(attacker);
  if (box === null) return null;
  if (!boxesOverlap(box, bodyBox(defender))) return null;
  const move = MOVES[attacker.attackId];
  const blocked = isBlocking(defender, attacker);
  const contactX = defender.x - (defender.x - attacker.x) * 0.2;
  return {
    blocked,
    damage: blocked ? BLOCK.chip : move.damage,
    hitstop: move.hitstop,
    stun: blocked ? BLOCK.stun : move.stun,
    push: blocked ? move.push * 0.25 : move.push,
    contactX,
    contactY: box.y + box.height / 2,
    meterGain: move.meter,
  };
}

/** Make the projectile a special throws, leaving the attacker's fist. */
export function spawnProjectile(attacker, id) {
  const front = attacker.x + (attacker.facing * FIGHTER.width) / 2;
  return {
    id,
    owner: attacker.index,
    x: front + attacker.facing * 20,
    y: attacker.y - 118,
    vx: attacker.facing * PROJECTILE.speed,
    width: PROJECTILE.width,
    height: PROJECTILE.height,
    life: PROJECTILE.life,
  };
}

/**
 * Resolve a projectile touching a fighter. Projectiles are blockable and
 * vanish on any hit, blocked or not.
 */
export function resolveProjectileHit(projectile, defender, owner) {
  const box = { x: projectile.x - projectile.width / 2, y: projectile.y - projectile.height / 2, width: projectile.width, height: projectile.height };
  if (!boxesOverlap(box, bodyBox(defender))) return null;
  const move = MOVES.special;
  const blocked = isBlocking(defender, owner);
  return {
    blocked,
    damage: blocked ? BLOCK.chip : move.damage,
    hitstop: move.hitstop,
    stun: blocked ? BLOCK.stun : move.stun,
    push: blocked ? move.push * 0.25 : move.push,
    contactX: projectile.x,
    contactY: projectile.y,
    meterGain: 0,
  };
}

/** Apply a resolved hit: health, meter, stun and knockback. Damage scales with the attacker's PWR stat. */
export function applyHit(attacker, defender, hit) {
  const damage = Math.max(1, Math.round(hit.damage * attacker.powerMul));
  defender.health = Math.max(0, defender.health - damage);
  defender.state = 'hit';
  defender.stateT = hit.stun / 60;
  defender.attackId = null;
  defender.vx = Math.sign(defender.x - attacker.x || 1) * hit.push;
  defender.flashT = 0.12;
  attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + hit.meterGain);
  if (!hit.blocked) defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + 4);
  return defender.health <= 0;
}

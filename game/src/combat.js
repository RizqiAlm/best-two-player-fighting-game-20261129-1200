// The match: two fighters, rounds, a timer, hitstop, slow motion and the
// particles that make a hit read. Combat owns the whole fight — the title
// screen, the round intro, the fighting itself, the KO and the match end —
// and steps it in fixed 1/60 s ticks so a staged screenshot replays exactly.
import { CPU_LEVELS, DASH, FIELD, FIGHTER, MOVES, PROJECTILE, ROUND_SECONDS, ROUNDS_TO_WIN, START_GAP, STEP } from './config.js';
import { createFighter, resetForRound, setKnockedOut, setWinner, bodyBox, isBusy } from './fighters.js';
import { applyHit, boxesOverlap, pickMove, resolveAttackHit, resolveProjectileHit, spawnProjectile } from './moves.js';
import { createComboState, registerHit, stepCombo } from './combo.js';
import { ambientParticle } from './arenas.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_OVER = 'over';

const ROUND_INTRO_SECONDS = 1.6;
const ROUND_END_SECONDS = 2.4;
const MATCH_END_SECONDS = 3.2;
const KO_SLOWMO_SECONDS = 1.1;

/** Make a fresh match: two fighters, round 1, timer full, nothing yet thrown. */
export function createMatch(seed) {
  const centre = FIELD.width / 2;
  return {
    random: createRandom(seed),
    screen: SCREEN_TITLE,
    menu: 0, // title menu: 0 LOCAL 2P, 1 VS CPU
    cpu: false, // VS CPU: the second fighter is driven by the autopilot
    cpuLevel: 1, // CPU difficulty: 0 EASY, 1 NORMAL, 2 HARD
    arena: 0, // arena index into ARENAS: 0 Ember, 1 Frost Bridge, 2 Neon Rooftop
    combo: createComboState(), // the live combo chain + its moment text
    damageNumbers: [], // floating "-8" numbers, drawn by the renderer
    select: { p1: 0, p2: 1, p1Locked: false, p2Locked: false },
    fighters: [
      createFighter(0, centre - START_GAP, 1),
      createFighter(1, centre + START_GAP, -1),
    ],
    round: 1,
    timer: ROUND_SECONDS,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    banner: '',
    bannerSub: '',
    hitstop: 0, // frozen frames after a hit lands
    slowmo: 0, // seconds of slow motion left after a KO
    timeScale: 1,
    projectiles: [],
    particles: [],
    sparks: [],
    shake: 0,
    nextProjectileId: 1,
    winner: -1,
    roundWinner: -1,
    tick: 0,
    paused: false,
    events: [], // one-frame sound cues the audio layer reads: punch, block, heavy, special, ko, bell
  };
}

/** A burst of hit sparks at a point, in the attacker's colour. */
export function spawnSparks(match, x, y, colour, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = match.random.next() * Math.PI * 2;
    const speed = 120 + match.random.next() * 420;
    match.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.22 + match.random.next() * 0.18,
      maxLife: 0.4,
      colour,
      size: 5 + match.random.next() * 8,
    });
  }
  match.shake = Math.max(match.shake, 7);
}

function spawnDust(match, x, y) {
  for (let i = 0; i < 6; i += 1) {
    match.particles.push({
      x: x + (match.random.next() - 0.5) * 40,
      y,
      vx: (match.random.next() - 0.5) * 90,
      vy: -20 - match.random.next() * 50,
      life: 0.4,
      maxLife: 0.4,
      colour: '#8a7a8f',
      size: 3 + match.random.next() * 4,
    });
  }
}

function startRound(match) {
  const centre = FIELD.width / 2;
  resetForRound(match.fighters[0], centre - START_GAP, 1);
  resetForRound(match.fighters[1], centre + START_GAP, -1);
  match.timer = ROUND_SECONDS;
  match.projectiles = [];
  match.particles = [];
  match.sparks = [];
  match.phase = 'intro';
  match.phaseT = ROUND_INTRO_SECONDS;
  match.banner = `ROUND ${match.round}`;
  match.bannerSub = 'FIGHT!';
  match.hitstop = 0;
  match.slowmo = 0;
  match.timeScale = 1;
  match.roundWinner = -1;
  match.events.push('bell');
}

function endRound(match, winnerIndex) {
  match.phase = 'roundEnd';
  match.phaseT = ROUND_END_SECONDS;
  match.roundWinner = winnerIndex;
  match.fighters[winnerIndex].roundsWon += 1;
  const loser = match.fighters[1 - winnerIndex];
  setKnockedOut(loser);
  setWinner(match.fighters[winnerIndex]);
  match.projectiles = [];
  match.banner = 'K.O.!';
  match.bannerSub = `${match.fighters[winnerIndex].roster.name} TAKES THE ROUND`;
  match.slowmo = KO_SLOWMO_SECONDS;
  match.timeScale = 0.3;
  match.events.push('ko');
}

function endMatch(match, winnerIndex) {
  match.phase = 'matchEnd';
  match.phaseT = MATCH_END_SECONDS;
  match.screen = SCREEN_OVER;
  match.winner = winnerIndex;
  match.banner = `${match.fighters[winnerIndex].roster.name} WINS!`;
  match.bannerSub = 'PRESS ENTER TO FIGHT AGAIN';
  match.events.push('ko');
}

function stepFighter(match, fighter, foe, pad, dt) {
  const step = STEP;
  if (fighter.state === 'ko' || fighter.state === 'win') return;
  fighter.flashT = Math.max(0, fighter.flashT - step);
  fighter.stateT = Math.max(0, fighter.stateT - step);
  fighter.dashCooldown = Math.max(0, fighter.dashCooldown - 1);

  if (fighter.state === 'hit') {
    fighter.x += fighter.vx * step;
    fighter.vx *= 0.86;
    if (fighter.stateT <= 0) fighter.state = 'idle';
  } else if (fighter.state === 'attack') {
    fighter.attackT += 1;
    const move = MOVES[fighter.attackId];
    const total = move.startup + move.active + move.recovery;
    if (fighter.attackT >= total) {
      fighter.state = 'idle';
      fighter.attackId = null;
    } else if (fighter.attackId === 'special' && fighter.attackT === move.startup + 1 && !fighter.attackHasHit) {
      fighter.attackHasHit = true;
      match.projectiles.push(spawnProjectile(fighter, match.nextProjectileId));
      match.nextProjectileId += 1;
      match.events.push('special');
    }
  } else {
    // Free to move: face the foe, walk, jump or guard.
    fighter.facing = foe.x >= fighter.x ? 1 : -1;
    // Double-tap a direction to dash: two taps of the same way inside
    // the double-tap window burst the fighter forward or back.
    const tapDir = pad.pressed.left ? -1 : pad.pressed.right ? 1 : 0;
    if (tapDir !== 0 && fighter.onGround && fighter.dashCooldown <= 0) {
      if (fighter.dashLastDir === tapDir && match.tick - fighter.dashLastTick <= DASH.doubleTapTicks) {
        fighter.dashT = DASH.frames;
        fighter.dashDir = tapDir;
        fighter.dashCooldown = DASH.cooldownTicks;
        fighter.dashLastDir = 0;
      } else {
        fighter.dashLastDir = tapDir;
        fighter.dashLastTick = match.tick;
      }
    }
    if (fighter.dashT > 0) {
      // Dashing: a fast burst, no attacks or guard until it ends.
      fighter.dashT -= 1;
      fighter.vx = fighter.dashDir * DASH.speed;
      fighter.x += fighter.vx * step;
      fighter.state = 'walk';
      fighter.walkPhase += step * 22;
      if (match.tick % 3 === 0) spawnDust(match, fighter.x, fighter.y);
    } else {
      fighter.blocking = pad.held.block && fighter.onGround;
      if (fighter.blocking) {
        fighter.state = 'block';
        fighter.vx = 0;
      } else if (!fighter.onGround) {
        fighter.state = 'jump';
      } else if (pad.held.left || pad.held.right) {
        const dir = (pad.held.right ? 1 : 0) - (pad.held.left ? 1 : 0);
        fighter.vx = dir * FIGHTER.walkSpeed * fighter.speedMul;
        fighter.x += fighter.vx * step;
        fighter.state = 'walk';
        fighter.walkPhase += step * 10;
      } else {
        fighter.vx = 0;
        fighter.state = 'idle';
      }
      if (pad.pressed.jump && fighter.onGround && !fighter.blocking) {
        fighter.vy = FIGHTER.jumpVelocity;
        fighter.onGround = false;
        fighter.state = 'jump';
        spawnDust(match, fighter.x, fighter.y);
      }
      const attackId = pickMove(fighter, pad);
      if (attackId !== null) {
        fighter.state = 'attack';
        fighter.attackId = attackId;
        fighter.attackT = 0;
        fighter.attackHasHit = false;
        fighter.stateT = (MOVES[attackId].startup + MOVES[attackId].active + MOVES[attackId].recovery) / 60;
        fighter.vx = 0;
        if (attackId === 'special') fighter.meter -= FIGHTER.specialCost;
      }
    }
  }

  // Gravity and the floor.
  if (!fighter.onGround) {
    fighter.vy += FIGHTER.gravity * step;
    fighter.y += fighter.vy * step;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === 'jump') fighter.state = 'idle';
      spawnDust(match, fighter.x, fighter.y);
    }
  }
  fighter.x = Math.max(FIGHTER.width / 2 + 8, Math.min(FIELD.width - FIGHTER.width / 2 - 8, fighter.x));
}

function keepApart(a, b) {
  const minGap = FIGHTER.width * 0.9;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap && a.onGround && b.onGround) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }
}

function stepProjectiles(match, dt) {
  for (let i = match.projectiles.length - 1; i >= 0; i -= 1) {
    const projectile = match.projectiles[i];
    projectile.x += projectile.vx * dt;
    projectile.life -= dt;
    if (projectile.life <= 0 || projectile.x < -60 || projectile.x > FIELD.width + 60) {
      match.projectiles.splice(i, 1);
    }
  }
}

function stepParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const particle = list[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    // Particles carry their own gravity (snow drifts, embers rise); the
    // default is the old 300 px/s^2 fall.
    particle.vy += (particle.gravity ?? 300) * dt;
    particle.life -= dt;
    if (particle.life <= 0) list.splice(i, 1);
  }
}

/** Step the title menu and the fighter select screen. Returns true when the fight should start. */
function stepMenuAndSelect(match, pads, confirm) {
  if (match.screen === SCREEN_TITLE) {
    if (pads[0].pressed.jump) match.menu = 0;
    if (pads[0].pressed.block) match.menu = 1;
    if (confirm) {
      match.cpu = match.menu === 1;
      match.screen = SCREEN_SELECT;
      match.select = { p1: 0, p2: 1, p1Locked: false, p2Locked: false };
    }
    return false;
  }
  // Fighter select: P1 steers with A/D and locks with F, P2 with arrows and comma.
  // P1 also picks the arena with W/S and, in VS CPU, the CPU level with G.
  const select = match.select;
  if (!select.p1Locked || !select.p2Locked) {
    if (pads[0].pressed.jump) match.arena = (match.arena + 2) % 3;
    if (pads[0].pressed.block) match.arena = (match.arena + 1) % 3;
    if (match.cpu && pads[0].pressed.kick) match.cpuLevel = (match.cpuLevel + 1) % 3;
  }
  if (pads[0].pressed.left && !select.p1Locked) select.p1 = (select.p1 + 3) % 4;
  if (pads[0].pressed.right && !select.p1Locked) select.p1 = (select.p1 + 1) % 4;
  if (pads[0].pressed.jab && !select.p1Locked) {
    select.p1Locked = true;
    match.events.push('bell');
  }
  if (match.cpu) {
    if (!select.p2Locked) {
      select.p2 = (select.p1 + 1 + Math.floor(match.random.next() * 3)) % 4;
      select.p2Locked = true;
    }
  } else {
    if (pads[1].pressed.left && !select.p2Locked) select.p2 = (select.p2 + 3) % 4;
    if (pads[1].pressed.right && !select.p2Locked) select.p2 = (select.p2 + 1) % 4;
    if (pads[1].pressed.jab && !select.p2Locked) {
      select.p2Locked = true;
      match.events.push('bell');
    }
  }
  if (select.p1Locked && select.p2Locked) {
    const centre = FIELD.width / 2;
    match.fighters = [
      createFighter(select.p1, centre - START_GAP, 1),
      createFighter(select.p2, centre + START_GAP, -1),
    ];
    match.screen = SCREEN_FIGHT;
    startRound(match);
    return true;
  }
  return false;
}

/**
 * Step the match one fixed tick. `pads` holds one pad per fighter; `confirm`
 * starts the fight from the title or rematches after it ends. Returns the
 * sound events this tick raised.
 */
export function stepMatch(match, pads, confirm) {
  match.events = [];
  match.tick += 1;
  if (match.screen === SCREEN_TITLE || match.screen === SCREEN_SELECT) {
    stepMenuAndSelect(match, pads, confirm);
    return match.events;
  }
  if (match.screen === SCREEN_OVER) {
    if (confirm) {
      match.screen = SCREEN_TITLE;
      match.fighters[0].roundsWon = 0;
      match.fighters[1].roundsWon = 0;
      match.round = 1;
      match.winner = -1;
    }
    return match.events;
  }

  // Hitstop freezes everything but the sparks.
  if (match.hitstop > 0) {
    match.hitstop -= 1;
    stepParticles(match.sparks, STEP);
    return match.events;
  }

  const dt = STEP * match.timeScale;
  if (match.slowmo > 0) {
    match.slowmo -= STEP;
    if (match.slowmo <= 0) match.timeScale = 1;
  }
  match.shake = Math.max(0, match.shake - 0.9);

  if (match.phase === 'intro') {
    match.phaseT -= STEP;
    if (match.phaseT <= 0) {
      match.phase = 'fight';
      match.banner = '';
      match.bannerSub = '';
    }
    return match.events;
  }
  if (match.phase === 'roundEnd') {
    match.phaseT -= STEP;
    stepParticles(match.sparks, dt);
    stepParticles(match.particles, dt);
    if (match.phaseT <= 0) {
      if (match.fighters[match.roundWinner].roundsWon >= ROUNDS_TO_WIN) {
        endMatch(match, match.roundWinner);
      } else {
        match.round += 1;
        startRound(match);
      }
    }
    return match.events;
  }
  if (match.phase === 'matchEnd') {
    match.phaseT -= STEP;
    stepParticles(match.sparks, dt);
    return match.events;
  }

  // Fighting: the timer, then each fighter, then the hits between them.
  match.timer -= STEP;
  const fightPads = match.cpu ? [pads[0], autopilotPad(match, 1, match.random)] : pads;
  const [first, second] = match.fighters;
  stepFighter(match, first, second, fightPads[0], dt);
  stepFighter(match, second, first, fightPads[1], dt);
  keepApart(first, second);

  for (const [attacker, defender] of [[first, second], [second, first]]) {
    if (attacker.state === 'attack' && !attacker.attackHasHit && attacker.attackId !== 'special') {
      const hit = resolveAttackHit(attacker, defender);
      if (hit !== null) {
        attacker.attackHasHit = true;
        // A counter: the defender was winding up an attack when hit.
        const isCounter = defender.state === 'attack' && defender.attackId !== null
          && defender.attackT <= MOVES[defender.attackId].startup;
        const killed = applyHit(attacker, defender, hit);
        for (const event of registerHit(match, attacker, defender, hit, isCounter)) match.events.push(event);
        spawnSparks(match, hit.contactX, hit.contactY, hit.blocked ? '#bfe9ff' : attacker.roster.glow, hit.blocked ? 8 : 16);
        match.hitstop = hit.hitstop;
        match.events.push(hit.blocked ? 'block' : attacker.attackId === 'heavy' ? 'heavy' : 'punch');
        if (killed) {
          endRound(match, attacker.index);
          return match.events;
        }
      }
    }
  }

  for (let i = match.projectiles.length - 1; i >= 0; i -= 1) {
    const projectile = match.projectiles[i];
    const owner = match.fighters[projectile.owner];
    const defender = match.fighters[1 - projectile.owner];
    const hit = resolveProjectileHit(projectile, defender, owner);
    if (hit !== null) {
      match.projectiles.splice(i, 1);
      const isCounter = defender.state === 'attack' && defender.attackId !== null
        && defender.attackT <= MOVES[defender.attackId].startup;
      const killed = applyHit(owner, defender, hit);
      for (const event of registerHit(match, owner, defender, hit, isCounter)) match.events.push(event);
      spawnSparks(match, hit.contactX, hit.contactY, owner.roster.glow, hit.blocked ? 8 : 18);
      match.hitstop = hit.hitstop;
      match.events.push(hit.blocked ? 'block' : 'heavy');
      if (killed) {
        endRound(match, owner.index);
        return match.events;
      }
    }
  }

  stepProjectiles(match, dt);
  stepParticles(match.sparks, dt);
  stepParticles(match.particles, dt);
  stepCombo(match, dt);

  // Ambient particles drift from the arena: embers, snow or neon sparks.
  if (match.tick % 12 === 0) {
    match.particles.push(ambientParticle(match));
  }

  if (match.timer <= 0) {
    const [a, b] = match.fighters;
    if (a.health === b.health) {
      match.banner = 'DRAW';
      match.bannerSub = 'ROUND AGAIN';
      match.phase = 'roundEnd';
      match.phaseT = ROUND_END_SECONDS;
      match.roundWinner = -1;
      return match.events;
    }
    endRound(match, a.health > b.health ? 0 : 1);
  }
  return match.events;
}

/**
 * A tiny autopilot that plays one fighter: walk in, strike in range, guard
 * sometimes. Its difficulty comes from match.cpuLevel — EASY reacts slowly
 * and rarely guards, NORMAL is the old behaviour, HARD guards half the
 * incoming attacks, strikes more often and dashes in.
 */
export function autopilotPad(match, index, random) {
  const me = match.fighters[index];
  const foe = match.fighters[1 - index];
  const pad = { held: {}, pressed: {} };
  for (const key of ['left', 'right', 'jump', 'block', 'jab', 'kick', 'heavy', 'special']) {
    pad.held[key] = false;
    pad.pressed[key] = false;
  }
  if (me.state === 'ko' || me.state === 'win' || me.state === 'hit' || me.state === 'attack') return pad;
  const level = CPU_LEVELS[match.cpuLevel] ?? CPU_LEVELS[1];
  // Reaction and aggression by level: block chance, attack odds, jump odds.
  const tune = level.id === 'easy'
    ? { block: 0.12, special: 0.03, heavy: 0.10, kick: 0.25, jab: 0.45, guard: 0.50, jump: 0.01, dash: 0 }
    : level.id === 'hard'
      ? { block: 0.5, special: 0.12, heavy: 0.30, kick: 0.55, jab: 0.85, guard: 0.90, jump: 0.04, dash: 0.06 }
      : { block: 0.3, special: 0.08, heavy: 0.2, kick: 0.45, jab: 0.7, guard: 0.76, jump: 0.02, dash: 0.01 };
  const distance = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  if (foe.state === 'attack' && distance < 220 && random.next() < tune.block) {
    pad.held.block = true;
    return pad;
  }
  if (distance > 150) {
    pad.held[toward] = true;
    // A double-tap now and then: the dash logic in stepFighter turns two
    // quick taps of the same direction into a burst.
    if (random.next() < tune.dash) pad.pressed[toward] = true;
    if (random.next() < tune.jump) pad.pressed.jump = true;
    return pad;
  }
  const roll = random.next();
  if (roll < tune.special && me.meter >= FIGHTER.specialCost) pad.pressed.special = true;
  else if (roll < tune.heavy) pad.pressed.heavy = true;
  else if (roll < tune.kick) pad.pressed.kick = true;
  else if (roll < tune.jab) pad.pressed.jab = true;
  else if (roll < tune.guard) pad.held.block = true;
  return pad;
}

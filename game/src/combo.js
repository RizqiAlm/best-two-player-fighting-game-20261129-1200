// The combo system: chained hits, floating damage numbers and counters.
// A combo is a run of unblocked hits by one fighter inside a short window
// (~1.2 s). A hit that lands while the defender is winding up an attack is
// a COUNTER. A blocked hit breaks the chain. The match owns the live combo
// and the damage numbers; this file only computes them and the renderer
// draws them, so the rules stay testable from a play-test.
import { COMBO } from './config.js';

/** The live combo state on a fresh match. */
export function createComboState() {
  return {
    attacker: -1, // index of the fighter chaining hits, -1 = no chain
    count: 0,
    windowT: 0, // seconds left in the chain window
    text: '', // big moment text for the current chain, '' when none
    textT: 0, // seconds the text stays up
  };
}

/** The moment text for a chain of `count` hits. */
export function comboMomentText(count) {
  if (count >= 4) return `${count} HITS! CHAIN COMBO`;
  return `${count} HIT COMBO!`;
}

/**
 * Register one hit that landed. `isCounter` is true when the defender was
 * winding up an attack. Returns the event names the renderer and audio
 * should see: 'combo' when the chain grows past one hit, 'counter' on a
 * counter hit. A blocked hit breaks the attacker's chain and shows no
 * damage number.
 */
export function registerHit(match, attacker, defender, hit, isCounter) {
  const combo = match.combo;
  const events = [];
  if (hit.blocked) {
    if (combo.attacker === attacker.index) {
      combo.attacker = -1;
      combo.count = 0;
      combo.windowT = 0;
      combo.text = '';
    }
    return events;
  }
  if (combo.attacker === attacker.index && combo.windowT > 0) combo.count += 1;
  else {
    combo.attacker = attacker.index;
    combo.count = 1;
  }
  combo.windowT = COMBO.windowSeconds;
  // A floating damage number at the point of contact, in the attacker's colour.
  match.damageNumbers.push({
    x: hit.contactX,
    y: hit.contactY,
    text: `-${Math.max(1, Math.round(hit.damage * attacker.powerMul))}`,
    life: 0.9,
    maxLife: 0.9,
    colour: attacker.roster.glow,
  });
  if (isCounter) {
    events.push('counter');
    combo.text = 'COUNTER!';
    combo.textT = 0.9;
  } else if (combo.count >= 2) {
    events.push('combo');
    combo.text = comboMomentText(combo.count);
    combo.textT = 0.9;
  }
  return events;
}

/** Tick the combo window, its moment text and the damage numbers down. */
export function stepCombo(match, dt) {
  const combo = match.combo;
  if (combo.windowT > 0) {
    combo.windowT -= dt;
    if (combo.windowT <= 0) {
      combo.attacker = -1;
      combo.count = 0;
      combo.text = '';
    }
  }
  if (combo.textT > 0) combo.textT -= dt;
  for (let i = match.damageNumbers.length - 1; i >= 0; i -= 1) {
    const number = match.damageNumbers[i];
    number.life -= dt;
    if (number.life <= 0) match.damageNumbers.splice(i, 1);
  }
}

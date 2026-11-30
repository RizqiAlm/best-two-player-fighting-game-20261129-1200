// The three arenas: Ember (sunset, the original), Frost Bridge (ice, snow,
// aurora) and Neon Rooftop (city rain, magenta and cyan). Each arena is a
// full palette plus its ambient particle kind, so the sky, the mountains,
// the platform and the drifting particles all change together when the
// arena changes. The renderer reads the match's arena index; nothing else
// in the game cares which arena is picked, so the fight plays identically
// on all three.
import { FIELD } from './config.js';

export const ARENAS = [
  {
    id: 'ember',
    name: 'EMBER ARENA',
    desc: 'Sunset duel on the burning platform',
    kind: 'ember',
    skyTop: '#070312',
    skyMid: '#1a0b33',
    skyLow: '#3d1454',
    horizonGlow: '#c65a3c',
    sun: '#ffd98a',
    sunRing: '#ff7a2e',
    sunGlow: 'rgba(255,190,80,0.55)',
    mountainFar: '#1c0f2e',
    mountainNear: '#12081f',
    rimFar: 'rgba(255,122,46,0.30)',
    rimNear: 'rgba(55,224,255,0.25)',
    floor: '#05030a',
    platform: '#180c26',
    platformEdge: '#2a1840',
    rim: '#37e0ff',
    pylonL: '#ff7a2e',
    pylonR: '#37e0ff',
    particles: ['#ff9a3c', '#7ce7ff'],
  },
  {
    id: 'frost',
    name: 'FROST BRIDGE',
    desc: 'A frozen bridge under the aurora',
    kind: 'snow',
    skyTop: '#02060f',
    skyMid: '#0a1a33',
    skyLow: '#123a5c',
    horizonGlow: '#7cc8ff',
    sun: '#eaf7ff',
    sunRing: '#7ce7ff',
    sunGlow: 'rgba(190,230,255,0.45)',
    mountainFar: '#0d1a2e',
    mountainNear: '#081222',
    rimFar: 'rgba(124,231,255,0.35)',
    rimNear: 'rgba(255,255,255,0.25)',
    floor: '#04070d',
    platform: '#0d1a2e',
    platformEdge: '#16324a',
    rim: '#7ce7ff',
    pylonL: '#7ce7ff',
    pylonR: '#ffffff',
    particles: ['#dff4ff', '#7ce7ff'],
  },
  {
    id: 'neon',
    name: 'NEON ROOFTOP',
    desc: 'Rain-slick rooftop, city lights below',
    kind: 'spark',
    skyTop: '#05010a',
    skyMid: '#160a2e',
    skyLow: '#2e0f4d',
    horizonGlow: '#ff4fd8',
    sun: '#ff8ae2',
    sunRing: '#ff4fd8',
    sunGlow: 'rgba(255,79,216,0.40)',
    mountainFar: '#140a26',
    mountainNear: '#0d0618',
    rimFar: 'rgba(255,79,216,0.35)',
    rimNear: 'rgba(55,224,255,0.30)',
    floor: '#030208',
    platform: '#120a24',
    platformEdge: '#241640',
    rim: '#ff4fd8',
    pylonL: '#ff4fd8',
    pylonR: '#37e0ff',
    particles: ['#ff4fd8', '#37e0ff'],
  },
];

/** One ambient particle for the match's arena. */
export function ambientParticle(match) {
  const arena = ARENAS[match.arena];
  const colour = arena.particles[Math.floor(match.random.next() * arena.particles.length)];
  if (arena.kind === 'snow') {
    // Snowflakes drift down across the whole sky, slowly.
    return {
      x: match.random.next() * FIELD.width,
      y: match.random.next() * 420,
      vx: -12 - match.random.next() * 18,
      vy: 34 + match.random.next() * 40,
      life: 8,
      maxLife: 8,
      colour,
      size: 2 + match.random.next() * 3,
      gravity: 0,
    };
  }
  if (arena.kind === 'spark') {
    // Neon sparks rise fast off the wet rooftop.
    return {
      x: 90 + match.random.next() * (FIELD.width - 180),
      y: FIELD.groundY,
      vx: (match.random.next() - 0.5) * 30,
      vy: -60 - match.random.next() * 60,
      life: 1.1,
      maxLife: 1.1,
      colour,
      size: 2 + match.random.next() * 2,
      gravity: 0,
    };
  }
  // Embers drift up from the torches.
  return {
    x: 90 + match.random.next() * (FIELD.width - 180),
    y: FIELD.groundY,
    vx: (match.random.next() - 0.5) * 20,
    vy: -30 - match.random.next() * 40,
    life: 1.6,
    maxLife: 1.6,
    colour,
    size: 2 + match.random.next() * 3,
    gravity: 300,
  };
}

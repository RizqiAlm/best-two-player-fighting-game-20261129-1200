// Ember Clash — boot and the one loop. Input is read every frame, the match
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between four screens: title, fighter select, fight and
// match over. ?shot=cover|select|special|ko (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady, so a screenshot always catches a finished frame.
// ?auto=1 drives player 2 with the autopilot (a demo / CPU opponent).
import { STEP } from './config.js';
import { createMatch, stepMatch, autopilotPad, SCREEN_FIGHT, SCREEN_OVER, SCREEN_SELECT, SCREEN_TITLE } from './combat.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const autoP2 = params.get('auto') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(seed);
const renderer = createRenderer(canvas);
const input = createInput();
const audio = createAudio();
const SOUND_FOR_EVENT = { punch: 'punch', heavy: 'heavy', block: 'block', special: 'special', ko: 'ko', bell: 'bell' };

/**
 * The pads for a later sub-step of the same frame: the directions stay
 * held (a held key must keep walking), but one-frame edges — jump,
 * attacks, menu taps — are spent after the first sub-step that sees them.
 * Without this, one tap of W on the select screen cycled the arena two
 * or three times, because the frame's fixed steps all saw the same pad.
 */
function clearEdges(pads) {
  return pads.map((pad) => ({
    held: pad.held,
    pressed: { left: false, right: false, jump: false, block: false, jab: false, kick: false, heavy: false, special: false },
  }));
}

function playEvents(events) {
  for (const event of events) {
    const sound = SOUND_FOR_EVENT[event];
    if (sound !== undefined) audio[sound]();
  }
}

function announce(match) {
  if (match.screen === SCREEN_TITLE) return 'Ember Clash. Press Enter to choose your fighter.';
  if (match.screen === SCREEN_SELECT) return 'Choose your fighter.';
  if (match.screen === SCREEN_OVER) return `${match.fighters[match.winner].roster.name} wins. Press Enter to fight again.`;
  if (match.phase === 'intro') return `Round ${match.round}. Fight!`;
  if (match.banner !== '') return match.banner;
  const [p1, p2] = match.fighters;
  return `Round ${match.round}. ${p1.roster.name} ${Math.round(p1.health)} health, ${p2.roster.name} ${Math.round(p2.health)} health.`;
}

if (shot !== null) {
  // Screenshot staging: no loop, no input, just the staged frame, twice.
  // &arena=N stages the scene on that arena (0 Ember, 1 Frost, 2 Neon).
  const arenaParam = Number.parseInt(params.get('arena') ?? '', 10);
  if (Number.isInteger(arenaParam) && arenaParam >= 0 && arenaParam <= 2) match.arena = arenaParam;
  stageShot(shot, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, 1.234);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  let accumulator = 0;
  let time = 0;

  function frame(now) {
    const frameSeconds = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += frameSeconds;
    accumulator += frameSeconds;
    const { pads, confirm, pause } = input.read();
    if (confirm || pads[0].pressed.jab || pads[1].pressed.jab) audio.unlock();
    if (pause && match.screen === SCREEN_FIGHT) {
      match.paused = !match.paused;
    }
    if (!match.paused) {
      const effectivePads = autoP2
        ? [pads[0], autopilotPad(match, 1, match.random)]
        : pads;
      let stepPads = effectivePads;
      let stepConfirm = confirm;
      while (accumulator >= STEP) {
        const events = stepMatch(match, stepPads, stepConfirm);
        playEvents(events);
        accumulator -= STEP;
        stepPads = clearEdges(stepPads);
        stepConfirm = false;
      }
    }
    renderer.draw(match, time);
    const text = announce(match);
    if (status.textContent !== text) status.textContent = text;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Expose the match for play-tests and debugging.
window.__emberClash = match;

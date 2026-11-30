// Keyboard input for two players on one keyboard, read every frame.
// Player 1: A/D move, W jump, S block, F jab, G kick, H heavy, J special.
// Player 2: arrows move/jump/block, comma jab, period kick, slash heavy, M special.
// Enter confirms (title, rematch), Escape / P pauses. Each frame the game reads
// a fresh snapshot: `held` for directions and block, `pressed` for one-frame
// edges (jump and attacks) so a held key never repeats a move.

const PLAYER_ONE_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  jab: ['KeyF'],
  kick: ['KeyG'],
  heavy: ['KeyH'],
  special: ['KeyJ'],
};

const PLAYER_TWO_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  jab: ['Comma'],
  kick: ['Period'],
  heavy: ['Slash'],
  special: ['KeyM'],
};

const ACTIONS = ['left', 'right', 'jump', 'block', 'jab', 'kick', 'heavy', 'special'];

function blankPad() {
  const pad = { held: {}, pressed: {} };
  for (const action of ACTIONS) {
    pad.held[action] = false;
    pad.pressed[action] = false;
  }
  return pad;
}

/** Listen on the window and hand the game a pair of pads each frame. */
export function createInput() {
  const down = new Set();
  const edge = new Set();
  let confirmPressed = false;
  let pausePressed = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    if (event.code === 'Enter') confirmPressed = true;
    if (event.code === 'Escape' || event.code === 'KeyP') pausePressed = true;
    // Arrow keys and space scroll the page; the game owns them.
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    if (!down.has(event.code)) edge.add(event.code);
    down.add(event.code);
  }

  function onKeyUp(event) {
    down.delete(event.code);
  }

  function onBlur() {
    down.clear();
    edge.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  function readPad(mapping) {
    const pad = blankPad();
    for (const action of ACTIONS) {
      for (const code of mapping[action]) {
        if (down.has(code)) pad.held[action] = true;
        if (edge.has(code)) pad.pressed[action] = true;
      }
    }
    return pad;
  }

  return {
    /** The pads for this frame; call once per frame, it clears the edges. */
    read() {
      const pads = [readPad(PLAYER_ONE_KEYS), readPad(PLAYER_TWO_KEYS)];
      edge.clear();
      const confirm = confirmPressed;
      const pause = pausePressed;
      confirmPressed = false;
      pausePressed = false;
      return { pads, confirm, pause };
    },
    /** Stop listening (used only by tests). */
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}

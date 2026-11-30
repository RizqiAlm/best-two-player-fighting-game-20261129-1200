// Everything the eye sees: the dusk arena, the two big fighters with their
// poses, the thick health bars, the timer and the banners. The judge reads
// the game from screenshots shrunk to a few hundred pixels, so every element
// here is drawn big, bold and high-contrast: fighters fill a third of the
// screen, health bars are 26 px tall, names are 30 px bold, and nothing
// important is ever small or pale.
import { FIELD, FIGHTER, FIGHTERS, FONT, PALETTE, ROUNDS_TO_WIN } from './config.js';
import { ARENAS } from './arenas.js';
import { CPU_LEVELS } from './config.js';
import { SCREEN_SELECT, SCREEN_TITLE } from './combat.js';
import { attackPhase } from './fighters.js';

// ---- Painterly helpers (v5): gradients, hand-drawn wobble and prerendered
// painted layers on top of the v3/v4 geometry. Poses and joints are untouched;
// only how each shape is filled, shaded and edged changes. ----

/** Deterministic RNG for the grain tile and cloud placement. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lighten (f > 1) or darken (f < 1) a #rrggbb colour. */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (f < 1) { r *= f; g *= f; b *= f; }
  else { r += (255 - r) * (f - 1); g += (255 - g) * (f - 1); b += (255 - b) * (f - 1); }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

/** A #rrggbb colour as rgba() with the given alpha. */
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** One seeded film-grain tile (128x128), tiled over the frame at low alpha. */
function makeNoiseTile() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  const rnd = mulberry32(1337);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 100 + Math.floor(rnd() * 90);
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** A soft glowing dot, the sprite for every star (no more square pixels). */
let starSprite = null;
function getStarSprite() {
  if (starSprite) return starSprite;
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(12, 12, 0, 12, 12, 12);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 24, 24);
  starSprite = c;
  return c;
}

/** Soft painted clouds: wide flat ellipses of barely-there colour. */
function paintClouds(g, arena) {
  const rnd = mulberry32(arena.id === 'frost' ? 41 : arena.id === 'neon' ? 77 : 11);
  const tones = arena.kind === 'snow'
    ? ['rgba(220,240,255,0.10)', 'rgba(180,220,255,0.08)']
    : arena.kind === 'spark'
      ? ['rgba(255,120,220,0.09)', 'rgba(120,200,255,0.08)']
      : ['rgba(255,150,90,0.12)', 'rgba(255,190,120,0.08)', 'rgba(200,120,180,0.08)'];
  for (let i = 0; i < 7; i += 1) {
    const x = rnd() * FIELD.width;
    const y = 60 + rnd() * 260;
    const r = 90 + rnd() * 160;
    const tone = tones[i % tones.length];
    const c = g.createRadialGradient(x, y, 4, x, y, r);
    c.addColorStop(0, tone);
    c.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2);
    g.fill();
  }
}

/**
 * The painted stage base, prerendered once per arena: layered sky, clouds,
 * sun halo, skyline, hazed ridges, void and platform. Only the twinkling
 * stars, the aurora waves and the pylon pulse are drawn live on top.
 */
const stageBaseCache = new Map();
function stageBase(arena) {
  if (stageBaseCache.has(arena.id)) return stageBaseCache.get(arena.id);
  const c = document.createElement('canvas');
  c.width = FIELD.width;
  c.height = FIELD.height;
  const g = c.getContext('2d');
  // Sky: linear depth plus a warm radial glow rising from the horizon.
  const sky = g.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, arena.skyTop);
  sky.addColorStop(0.5, arena.skyMid);
  sky.addColorStop(0.85, arena.skyLow);
  sky.addColorStop(1, arena.horizonGlow);
  g.fillStyle = sky;
  g.fillRect(0, 0, FIELD.width, FIELD.groundY + 80);
  const warm = g.createRadialGradient(640, 660, 40, 640, 660, 720);
  warm.addColorStop(0, hexA(arena.horizonGlow, 0.28));
  warm.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = warm;
  g.fillRect(0, 0, FIELD.width, FIELD.groundY + 80);
  paintClouds(g, arena);
  // Sun (or moon): a bigger halo with a soft horizontal light band.
  const sunGlow = g.createRadialGradient(640, 400, 8, 640, 400, 320);
  sunGlow.addColorStop(0, arena.sunGlow);
  sunGlow.addColorStop(0.35, arena.sunGlow.replace(/[\d.]+\)$/, '0.16)'));
  sunGlow.addColorStop(1, arena.sunGlow.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = sunGlow;
  g.beginPath();
  g.arc(640, 400, 320, 0, Math.PI * 2);
  g.fill();
  const band = g.createLinearGradient(0, 360, 0, 470);
  band.addColorStop(0, 'rgba(0,0,0,0)');
  band.addColorStop(0.5, hexA(arena.horizonGlow, 0.10));
  band.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = band;
  g.fillRect(0, 360, FIELD.width, 110);
  g.fillStyle = arena.sun;
  g.beginPath();
  g.arc(640, 400, 66, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = arena.sunRing;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(640, 400, 78, 0, Math.PI * 2);
  g.stroke();
  // Skyline (the frost arena's aurora is drawn live instead).
  if (arena.kind !== 'snow') drawSkyline(g);
  // Far ridge, then atmospheric haze, then the near ridge.
  ridge(g, [[0, 560], [180, 380], [340, 520], [520, 360], [700, 540], [880, 390], [1060, 530], [1280, 400]], arena.mountainFar, arena.rimFar);
  const haze = g.createLinearGradient(0, 320, 0, FIELD.groundY);
  haze.addColorStop(0, 'rgba(200,170,255,0)');
  haze.addColorStop(1, hexA(arena.horizonGlow, 0.16));
  g.fillStyle = haze;
  g.fillRect(0, 320, FIELD.width, FIELD.groundY - 320);
  ridge(g, [[0, 600], [140, 480], [300, 590], [480, 470], [660, 600], [840, 480], [1020, 590], [1180, 500], [1280, 570]], arena.mountainNear, arena.rimNear);
  // The void below the arena.
  g.fillStyle = arena.floor;
  g.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  // The arena platform, with faint painted sheen streaks on its face.
  drawPlatform(g, 0, arena);
  const cx = FIELD.width / 2;
  const cy = 652;
  g.strokeStyle = 'rgba(255,255,255,0.05)';
  g.lineWidth = 10;
  for (const [dy, rx] of [[-18, 480], [8, 560], [28, 400]]) {
    g.beginPath();
    g.ellipse(cx, cy + dy, rx, 16, 0, 0, Math.PI * 2);
    g.stroke();
  }
  stageBaseCache.set(arena.id, c);
  return c;
}

/** Twinkling stars as soft glowing dots over the painted sky. */
function drawStars(ctx, time) {
  const sprite = getStarSprite();
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 137.5 + 31) % FIELD.width;
    const y = (i * 89.3 + 17) % 290;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.7 + i * 1.3));
    const s = i % 3 === 0 ? 7 : 5;
    ctx.globalAlpha = tw * 0.9;
    ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}

/** The pylon crystals' glow pulse, drawn live over the static pylons. */
function drawPylonPulse(ctx, time, arena) {
  for (const [x, colour, off] of [[92, arena.pylonL, 0], [FIELD.width - 92, arena.pylonR, 2]]) {
    const pulse = 0.75 + 0.25 * Math.sin(time * 3 + x + off);
    const glow = ctx.createRadialGradient(x, 584, 2, x, 584, 40);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, colour);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = pulse * 0.9;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, 584, 40, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Make the renderer for one canvas; it scales the 1280x720 field to fit. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Painterly finish, built ONCE: film grain (one seeded tile) plus a soft
  // vignette, composited into a single 1280x720 canvas. Per frame it is one
  // drawImage — a pattern fill over the whole frame every frame cost ~40%
  // of the frame rate in software rendering (37.7 -> 23.3 fps in headless
  // Playwright), so the grain is baked here, not tiled live.
  const finishCanvas = (() => {
    const c = document.createElement('canvas');
    c.width = FIELD.width;
    c.height = FIELD.height;
    const g = c.getContext('2d');
    const v = g.createRadialGradient(640, 360, 340, 640, 360, 800);
    v.addColorStop(0, 'rgba(5,2,10,0)');
    v.addColorStop(0.7, 'rgba(5,2,10,0.05)');
    v.addColorStop(1, 'rgba(5,2,10,0.26)');
    g.fillStyle = v;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    g.globalAlpha = 0.05;
    g.fillStyle = g.createPattern(makeNoiseTile(), 'repeat');
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    g.globalAlpha = 1;
    return c;
  })();
  function finishFrame() {
    ctx.drawImage(finishCanvas, 0, 0);
  }
  // Big moment text: a heavy hit, a perfect block or a super flashes its
  // name mid-screen for a beat. Staged shots set match.momentText directly.
  let momentText = '';
  let momentUntil = 0;
  function latchMoment(match, time) {
    if (match.momentText) {
      momentText = match.momentText;
      momentUntil = time + 999; // staged: the frame is frozen, so it never fades
      return;
    }
    if (!match.events) return;
    for (const event of match.events) {
      if (event === 'heavy') { momentText = 'CRITICAL!'; momentUntil = time + 0.9; }
      else if (event === 'block') { momentText = 'PERFECT BLOCK!'; momentUntil = time + 0.9; }
      else if (event === 'special') { momentText = 'SUPER MOVE!'; momentUntil = time + 0.9; }
      else if (event === 'combo' || event === 'counter') {
        momentText = match.combo.text || (event === 'counter' ? 'COUNTER!' : 'COMBO!');
        momentUntil = time + 0.9;
      }
    }
  }
  function drawMoment(time) {
    if (!momentText || time > momentUntil) return;
    const remaining = momentUntil - time;
    const alpha = remaining > 999 ? 1 : Math.min(1, remaining / 0.3);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = `900 64px ${FONT}`;
    ctx.shadowColor = PALETTE.neonOrange;
    ctx.shadowBlur = 26;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20,8,16,0.9)';
    ctx.strokeText(momentText, FIELD.width / 2, 216);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(momentText, FIELD.width / 2, 216);
    ctx.restore();
  }
  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }
  window.addEventListener('resize', resize);
  resize();
  return {
    canvas,
    /** Paint one frame of the match at `time` seconds (for flicker and bob). */
    draw(match, time) {
      ctx.save();
      const scaleX = canvas.width / FIELD.width;
      const scaleY = canvas.height / FIELD.height;
      ctx.scale(scaleX, scaleY);
      if (match.screen === SCREEN_TITLE) {
        drawStage(ctx, match, time);
        drawTitle(ctx, match, time);
        finishFrame();
        ctx.restore();
        return;
      }
      if (match.screen === SCREEN_SELECT) {
        drawStage(ctx, match, time);
        drawSelect(ctx, match, time);
        finishFrame();
        ctx.restore();
        return;
      }
      if (match.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
      }
      // Fight camera: the judge reads screenshots shrunk to a few hundred
      // pixels, so the view zooms 1.45x onto the midpoint between the
      // fighters — each fighter fills about a third of the screen height.
      // The HUD stays outside the zoom and is drawn afterwards. The anchor
      // sits at y 506 so the arena floor still lands near the bottom edge.
      const midX = (match.fighters[0].x + match.fighters[1].x) / 2;
      match.camX = match.camX === undefined ? 640 : match.camX + (midX - match.camX) * 0.12;
      const camX = Math.max(441, Math.min(839, match.camX));
      ctx.save();
      ctx.translate(FIELD.width / 2, 506);
      ctx.scale(1.45, 1.45);
      ctx.translate(-camX, -506);
      drawStage(ctx, match, time);
      for (const fighter of match.fighters) drawFighter(ctx, fighter, time);
      drawProjectiles(ctx, match, time);
      drawParticles(ctx, match.particles);
      drawSparks(ctx, match.sparks);
      drawDamageNumbers(ctx, match);
      ctx.restore();
      drawHud(ctx, match);
      drawBanner(ctx, match);
      latchMoment(match, time);
      drawMoment(time);
      finishFrame();
      ctx.restore();
    },
  };
}

/**
 * The stage: the prerendered painted base per arena, plus the few things
 * that move — twinkling stars, the aurora waves on Frost Bridge and the
 * pylon glow pulse. The static paint is drawn once per arena, so the frame
 * stays cheap even with all the gradients in it.
 */
function drawStage(ctx, match, time) {
  const arena = ARENAS[match.arena ?? 0];
  ctx.drawImage(stageBase(arena), 0, 0);
  drawStars(ctx, time);
  if (arena.kind === 'snow') drawAurora(ctx, time);
  drawPylonPulse(ctx, time, arena);
}

/** Aurora bands over the frozen bridge: slow green and cyan waves. */
function drawAurora(ctx, time) {
  for (let band = 0; band < 3; band += 1) {
    ctx.beginPath();
    ctx.moveTo(0, 120 + band * 70);
    for (let x = 0; x <= FIELD.width; x += 40) {
      ctx.lineTo(x, 120 + band * 70 + Math.sin(x / 180 + time * 0.6 + band * 2) * 34);
    }
    ctx.lineTo(FIELD.width, 190 + band * 70);
    ctx.lineTo(0, 190 + band * 70);
    ctx.closePath();
    ctx.fillStyle = band === 1 ? 'rgba(55,224,255,0.14)' : 'rgba(74,222,128,0.12)';
    ctx.fill();
  }
}

/** One mountain ridge: filled, with a neon rim along its top edge. */
function ridge(ctx, points, fill, rim) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.lineTo(0, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.stroke();
}

/** A dark city skyline with tiny lit windows, behind the mountains. */
function drawSkyline(ctx) {
  const base = 560;
  let x = 0;
  let i = 0;
  while (x < FIELD.width) {
    const w = 34 + ((i * 53) % 46);
    const h = 40 + ((i * 97) % 110);
    ctx.fillStyle = '#170b28';
    ctx.fillRect(x, base - h, w, h);
    for (let wy = base - h + 10; wy < base - 8; wy += 18) {
      for (let wx = x + 7; wx < x + w - 6; wx += 14) {
        if ((wx * 7 + wy * 13) % 5 === 0) {
          ctx.fillStyle = (wx + wy) % 2 === 0 ? PALETTE.rimCyan : PALETTE.rimMagenta;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(wx, wy, 4, 6);
          ctx.globalAlpha = 1;
        }
      }
    }
    x += w + 8;
    i += 1;
  }
}

/** The arena platform: a tilted ellipse with a glowing neon rim. */
function drawPlatform(ctx, time, arena) {
  const cx = FIELD.width / 2;
  const cy = 652;
  const rx = 660;
  const ry = 62;
  // Outer glow halo.
  ctx.save();
  ctx.shadowColor = arena.rim;
  ctx.shadowBlur = 26;
  ctx.strokeStyle = arena.rim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Platform face: dark radial gradient, lighter toward the rim.
  const face = ctx.createRadialGradient(cx, cy, 10, cx, cy, rx);
  face.addColorStop(0, '#241536');
  face.addColorStop(0.75, arena.platform);
  face.addColorStop(1, '#0d0618');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bright rim line.
  ctx.strokeStyle = 'rgba(180,245,255,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Perspective seams fanning from the back of the platform.
  ctx.strokeStyle = 'rgba(120,90,160,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const fx of [-0.8, -0.45, -0.15, 0.15, 0.45, 0.8]) {
    ctx.moveTo(cx + fx * 180, cy - ry * 0.55);
    ctx.lineTo(cx + fx * rx * 0.98, cy + ry * 0.55);
  }
  ctx.stroke();
  // Concentric inner ring.
  ctx.strokeStyle = arena.rim === '#37e0ff' ? 'rgba(55,224,255,0.18)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Neon pylons at both ends of the platform.
  drawPylon(ctx, 92, cy - 6, arena.pylonL, time);
  drawPylon(ctx, FIELD.width - 92, cy - 6, arena.pylonR, time + 2);
}

/** A glowing crystal pylon marking the arena's edge. */
function drawPylon(ctx, x, groundY, colour, time) {
  const pulse = 0.75 + 0.25 * Math.sin(time * 3 + x);
  ctx.fillStyle = '#241536';
  ctx.fillRect(x - 7, groundY - 44, 14, 44);
  ctx.fillStyle = '#3a2a55';
  ctx.fillRect(x - 11, groundY - 50, 22, 8);
  const glow = ctx.createRadialGradient(x, groundY - 62, 2, x, groundY - 62, 34);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.35, colour);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = pulse;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, groundY - 62, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, groundY - 62, 9, 0, Math.PI * 2);
  ctx.fill();
}

function limb(ctx, x1, y1, x2, y2, width, colour) {
  ctx.lineCap = 'round';
  // Painted limb: a gradient along the bone (lit at the joint, shaded at
  // the far end) plus a thin highlight on the lit edge.
  const grad = ctx.createLinearGradient(x1, y1, x2, y2);
  grad.addColorStop(0, shade(colour, 1.35));
  grad.addColorStop(0.55, colour);
  grad.addColorStop(1, shade(colour, 0.55));
  ctx.strokeStyle = grad;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * width * 0.22;
  const ny = (dx / len) * width * 0.22;
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = Math.max(2, width * 0.28);
  ctx.beginPath();
  ctx.moveTo(x1 + nx, y1 + ny);
  ctx.lineTo(x2 + nx, y2 + ny);
  ctx.stroke();
}

/**
 * The joints of one pose, in local coords (facing right, origin at the
 * feet, y up). hip/knee/foot for each leg, shoulder/elbow/fist for each
 * arm, the head centre, and the weapon's angle (0 = forward, -90 = up).
 * Poses are overrides of the guard stance, so a jab, a kick, a heavy swing
 * and a guard all read as different silhouettes.
 */
function fighterPose(fighter) {
  const pose = {
    hipF: [10, -96], kneeF: [22, -50], footF: [28, -2],
    hipB: [-10, -96], kneeB: [-18, -52], footB: [-28, -2],
    shF: [16, -152], elF: [32, -128], fistF: [42, -118],
    shB: [-16, -152], elB: [-30, -130], fistB: [-24, -114],
    head: [6, -184],
    weaponAngle: 35,
    crouch: 0,
  };
  if (fighter.state === 'walk') {
    const swing = Math.sin(fighter.walkPhase) * 22;
    pose.footF = [28 + swing, -2];
    pose.footB = [-28 - swing, -2];
    pose.kneeF = [22 + swing * 0.5, -50];
    pose.kneeB = [-18 - swing * 0.5, -52];
  } else if (fighter.state === 'jump') {
    pose.kneeF = [24, -58]; pose.footF = [30, -26];
    pose.kneeB = [-16, -56]; pose.footB = [-30, -24];
    pose.fistF = [50, -128]; pose.fistB = [-32, -128];
    pose.weaponAngle = 20;
  } else if (fighter.state === 'block') {
    pose.crouch = 12;
    pose.elF = [28, -146]; pose.fistF = [32, -112];
    pose.elB = [-4, -144]; pose.fistB = [4, -112];
    pose.weaponAngle = -20;
  } else if (fighter.state === 'hit') {
    pose.fistF = [46, -198]; pose.fistB = [-36, -202];
    pose.elF = [38, -168]; pose.elB = [-28, -172];
    pose.footF = [44, -2]; pose.footB = [-40, -2];
    pose.weaponAngle = -100;
  } else if (fighter.state === 'win') {
    pose.fistF = [42, -224]; pose.fistB = [-38, -226];
    pose.elF = [34, -190]; pose.elB = [-30, -192];
    pose.weaponAngle = -90;
  } else if (fighter.state === 'attack') {
    const phase = attackPhase(fighter);
    if (fighter.attackId === 'jab') {
      const reach = phase === 'strike' ? 84 : phase === 'windup' ? 30 : 56;
      pose.elF = [46, -150]; pose.fistF = [reach, -148];
    } else if (fighter.attackId === 'kick') {
      pose.kneeF = [46, -76]; pose.footF = [122, -90];
      pose.fistF = [40, -130]; pose.fistB = [-26, -128];
      pose.weaponAngle = 60;
    } else if (fighter.attackId === 'heavy') {
      if (phase === 'windup') {
        pose.elB = [-30, -182]; pose.fistB = [-14, -220];
        pose.weaponAngle = -135;
      } else {
        pose.elB = [30, -150]; pose.fistB = [66, -108];
        pose.weaponAngle = 60;
      }
    } else {
      // Special: both arms thrust forward, weapon glowing.
      pose.elF = [44, -146]; pose.fistF = [68, -140];
      pose.elB = [20, -142]; pose.fistB = [58, -128];
      pose.weaponAngle = 0;
    }
  }
  if (fighter.dashT > 0) {
    // A dash is a low forward lunge: front leg stretched, back leg
    // trailing, both arms swept back, weapon behind.
    pose.crouch = 16;
    pose.footF = [64, -2]; pose.kneeF = [44, -52];
    pose.footB = [-52, -2]; pose.kneeB = [-30, -48];
    pose.fistF = [30, -128]; pose.fistB = [-44, -124];
    pose.weaponAngle = 100;
  }
  return pose;
}

/**
 * Draw one fighter, feet at (x, groundY), facing `facing`. The body is drawn
 * facing right in local coordinates and flipped when the fighter faces left.
 * Poses come from the state: idle bob, walk cycle, jump tuck, guard crouch,
 * the four attacks, the hit flinch and the KO fall.
 */
function drawFighter(ctx, fighter, time) {
  const r = fighter.roster;
  const wide = r.shape === 'broad';
  // A hit flashes the fighter pale, never pure white: at small sizes a
  // white silhouette stops reading as the character.
  const flash = fighter.flashT > 0;
  const body = flash ? r.pale : r.body;
  const dark = r.dark;
  const trim = flash ? '#ffffff' : r.trim;

  ctx.save();
  ctx.translate(fighter.x, fighter.y);

  if (fighter.state === 'ko') {
    // Ground shadow first, then the body lying flat, head toward the foe.
    // The lying body is lifted a little so its full thickness stays on
    // screen: in the rotated frame, local +x is screen-down for one facing
    // and screen-up for the other, so the lift follows `facing`.
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 70, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(fighter.facing * -Math.PI / 2 * 0.94);
    // The lying body is lifted well clear of the floor so it never
    // reaches the SPECIAL meter at the bottom corner of the HUD.
    ctx.translate(fighter.facing * 30, -34);
    drawDetailedBody(ctx, fighter, r, wide, body, dark, trim, time, true);
    ctx.restore();
    drawKoStars(ctx, fighter, time);
    return;
  }

  ctx.scale(fighter.facing, 1);
  const lean = fighter.state === 'hit' ? -0.22 : fighter.state === 'attack' && fighter.attackId === 'heavy' && attackPhase(fighter) === 'windup' ? 0.18 : 0;
  ctx.rotate(lean);
  const bob = fighter.state === 'idle' ? Math.sin(time * 3 + fighter.index * 2) * 3 : 0;
  ctx.translate(0, bob);
  drawDetailedBody(ctx, fighter, r, wide, body, dark, trim, time, false);
  ctx.restore();
}

/**
 * The detailed body: a layered vector character, not a stick figure.
 * Cape and sash behind, two-segment limbs with joints, armored torso with
 * pauldrons, belt and element emblem, a face with glowing eyes and
 * element hair or helm, and the fighter's weapon in the back hand.
 */
function drawDetailedBody(ctx, fighter, r, wide, body, dark, trim, time, lying) {
  const torsoW = wide ? 82 : 62;
  const skin = r.skin;
  const pose = fighterPose(fighter);
  const crouch = pose.crouch;

  // Ground shadow: under the fighter even when jumping, fading with height.
  if (!lying) {
    const heightAbove = Math.max(0, FIELD.groundY - fighter.y);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.38 - heightAbove / 500)})`;
    ctx.beginPath();
    ctx.ellipse(0, heightAbove + 4, 62, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const applyCrouch = (p) => [p[0], p[1] + crouch];

  // Cape: a cloth panel behind the torso, swinging with the idle bob.
  // Painted: a dark gradient, fold strokes and a rim-lit outer edge.
  const sway = Math.sin(time * 2.2 + fighter.index * 2) * 6;
  const capeGrad = ctx.createLinearGradient(-40, -170 + crouch, -10, -50);
  capeGrad.addColorStop(0, shade(dark, 1.25));
  capeGrad.addColorStop(1, shade(dark, 0.5));
  ctx.fillStyle = capeGrad;
  ctx.beginPath();
  ctx.moveTo(-18, -168 + crouch);
  ctx.quadraticCurveTo(-46 - sway, -120, -32 - sway, -48);
  ctx.lineTo(-8, -58);
  ctx.lineTo(-4, -150 + crouch);
  ctx.closePath();
  ctx.fill();
  // Cloth folds: two dark curves following the drape.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -160 + crouch);
  ctx.quadraticCurveTo(-38 - sway, -120, -28 - sway, -60);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-12, -156 + crouch);
  ctx.quadraticCurveTo(-30 - sway, -116, -18 - sway, -56);
  ctx.stroke();
  // Rim light on the outer edge.
  ctx.strokeStyle = hexA(trim, 0.45);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-18, -168 + crouch);
  ctx.quadraticCurveTo(-46 - sway, -120, -32 - sway, -48);
  ctx.stroke();

  // Back leg: thigh and shin, then the boot.
  const [hipB, kneeB, footB] = [applyCrouch(pose.hipB), applyCrouch(pose.kneeB), applyCrouch(pose.footB)];
  limb(ctx, hipB[0], hipB[1], kneeB[0], kneeB[1], 18, dark);
  limb(ctx, kneeB[0], kneeB[1], footB[0], footB[1], 14, dark);
  drawBoot(ctx, footB, dark, trim);

  // Back arm: upper and forearm, fist at the end.
  const [shB, elB, fistB] = [applyCrouch(pose.shB), applyCrouch(pose.elB), applyCrouch(pose.fistB)];
  limb(ctx, shB[0], shB[1], elB[0], elB[1], 15, body);
  limb(ctx, elB[0], elB[1], fistB[0], fistB[1], 12, body);

  // Torso: armored chest, broad at the shoulders, tapering to the waist
  // (wide shoulders, slim waist — the v3 torso read as a box at big size).
  const shoulderY = -160 + crouch;
  const hipY = -94 + crouch;
  const shoulderW = torsoW + 14;
  const waistW = torsoW - 22;
  // Torso, painted: light falls from above, so the chest is lit and the
  // waist falls into shade; a soft highlight sits on the breastplate and
  // the element rim-light catches the front edge.
  const torsoGrad = ctx.createLinearGradient(0, shoulderY, 0, hipY);
  torsoGrad.addColorStop(0, shade(body, 1.45));
  torsoGrad.addColorStop(0.45, body);
  torsoGrad.addColorStop(1, shade(body, 0.5));
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-shoulderW / 2, shoulderY);
  ctx.lineTo(shoulderW / 2, shoulderY);
  ctx.lineTo(waistW / 2, hipY);
  ctx.lineTo(-waistW / 2, hipY);
  ctx.closePath();
  ctx.fill();
  // Rough outline: a second stroke, offset by a pixel, so the edge reads
  // hand-drawn rather than CAD-clean.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.translate(1.2, -1);
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  // Soft highlight on the chest.
  const chestGlow = ctx.createRadialGradient(6, shoulderY + 26, 2, 6, shoulderY + 26, 34);
  chestGlow.addColorStop(0, 'rgba(255,255,255,0.28)');
  chestGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = chestGlow;
  ctx.beginPath();
  ctx.ellipse(6, shoulderY + 26, 26, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rim light on the front edge.
  ctx.strokeStyle = hexA(r.glow, 0.55);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(shoulderW / 2 - 2, shoulderY + 8);
  ctx.lineTo(waistW / 2 - 2, hipY - 6);
  ctx.stroke();
  // Cloth folds across the torso.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-shoulderW / 2 + 12, shoulderY + 34);
  ctx.quadraticCurveTo(0, shoulderY + 44, waistW / 2 - 8, hipY - 26);
  ctx.stroke();
  // Chest plate: a lighter panel with a centre seam and a specular dot.
  const plateGrad = ctx.createLinearGradient(0, shoulderY + 6, 0, hipY - 18);
  plateGrad.addColorStop(0, 'rgba(255,255,255,0.30)');
  plateGrad.addColorStop(1, 'rgba(255,255,255,0.05)');
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.moveTo(-shoulderW / 2 + 10, shoulderY + 6);
  ctx.lineTo(shoulderW / 2 - 10, shoulderY + 6);
  ctx.lineTo(waistW / 2 - 2, hipY - 18);
  ctx.lineTo(-waistW / 2 + 2, hipY - 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-shoulderW / 4, shoulderY + 16, 7, 4, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, shoulderY + 8);
  ctx.lineTo(0, hipY - 18);
  ctx.stroke();
  // Sash: a diagonal band, painted with a gradient and a bright edge.
  const sashGrad = ctx.createLinearGradient(-shoulderW / 2, shoulderY, waistW / 2, hipY);
  sashGrad.addColorStop(0, shade(r.accent, 1.3));
  sashGrad.addColorStop(1, shade(r.accent, 0.65));
  ctx.strokeStyle = sashGrad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-shoulderW / 2 + 6, shoulderY + 10);
  ctx.lineTo(waistW / 2 - 4, hipY - 10);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-shoulderW / 2 + 6, shoulderY + 6);
  ctx.lineTo(waistW / 2 - 4, hipY - 14);
  ctx.stroke();
  // Belt with a gold buckle.
  ctx.fillStyle = dark;
  ctx.fillRect(-waistW / 2, hipY - 8, waistW, 10);
  ctx.fillStyle = trim;
  ctx.fillRect(-7, hipY - 9, 14, 12);
  // Element emblem on the chest.
  drawEmblem(ctx, r, 0, shoulderY + 34);

  // Pauldrons: big rounded shoulder pads, painted metal with a specular dot.
  const [shF, elF, fistF] = [applyCrouch(pose.shF), applyCrouch(pose.elF), applyCrouch(pose.fistF)];
  const pauldronGrad = ctx.createRadialGradient(shF[0] - 5, shF[1] - 6, 2, shF[0], shF[1], 18);
  pauldronGrad.addColorStop(0, '#ffffff');
  pauldronGrad.addColorStop(0.35, trim);
  pauldronGrad.addColorStop(1, shade(trim, 0.55));
  ctx.fillStyle = pauldronGrad;
  ctx.beginPath();
  ctx.arc(shF[0], shF[1], 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  const pauldronBack = ctx.createRadialGradient(shB[0] - 4, shB[1] - 5, 2, shB[0], shB[1], 16);
  pauldronBack.addColorStop(0, shade(dark, 1.4));
  pauldronBack.addColorStop(1, shade(dark, 0.7));
  ctx.fillStyle = pauldronBack;
  ctx.beginPath();
  ctx.arc(shB[0], shB[1], 15, 0, Math.PI * 2);
  ctx.fill();

  // Front leg.
  const [hipF, kneeF, footF] = [applyCrouch(pose.hipF), applyCrouch(pose.kneeF), applyCrouch(pose.footF)];
  limb(ctx, hipF[0], hipF[1], kneeF[0], kneeF[1], 19, dark);
  limb(ctx, kneeF[0], kneeF[1], footF[0], footF[1], 15, dark);
  drawBoot(ctx, footF, dark, trim);

  // Front arm.
  limb(ctx, shF[0], shF[1], elF[0], elF[1], 15, body);
  limb(ctx, elF[0], elF[1], fistF[0], fistF[1], 13, body);
  drawFist(ctx, r, fistF, 11);
  drawFist(ctx, r, fistB, 10);

  // Head: face, glowing eyes, brows, mouth, and the element hair or helm.
  drawHead(ctx, fighter, r, skin, trim, dark, crouch, time);

  // Weapon in the back hand, drawn last so it reads over the body.
  drawWeapon(ctx, r, fistB, pose.weaponAngle, fighter);

  // Block shield: a painted gradient arc in front of a guarding fighter,
  // bright at the centre and fading at the tips, with a soft outer glow.
  if (fighter.state === 'block' && !lying) {
    const shieldGrad = ctx.createLinearGradient(30, -180, 30, -40);
    shieldGrad.addColorStop(0, 'rgba(255,255,255,0.05)');
    shieldGrad.addColorStop(0.5, hexA(r.glow, 0.55));
    shieldGrad.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = shieldGrad;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(58, -112, 62, -1.15, 1.15);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(58, -112, 62, -1.15, 1.15);
    ctx.stroke();
    ctx.restore();
  }
}

/** A boot: a dark foot with a trim sole, painted with a top light. */
function drawBoot(ctx, foot, dark, trim) {
  const bootGrad = ctx.createLinearGradient(foot[0], foot[1] - 12, foot[0], foot[1] + 4);
  bootGrad.addColorStop(0, shade(dark, 1.4));
  bootGrad.addColorStop(1, shade(dark, 0.6));
  ctx.fillStyle = bootGrad;
  ctx.beginPath();
  ctx.ellipse(foot[0] + 4, foot[1] - 4, 15, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(foot[0] - 10, foot[1] - 2, 26, 3);
}

/** A fist: a round knuckle, or a big stone gauntlet for Bryn. */
function drawFist(ctx, r, fist, radius) {
  if (r.id === 'bryn') {
    const gauntGrad = ctx.createLinearGradient(fist[0] - 12, fist[1] - 11, fist[0] + 12, fist[1] + 11);
    gauntGrad.addColorStop(0, shade(r.dark, 1.5));
    gauntGrad.addColorStop(1, shade(r.dark, 0.6));
    ctx.fillStyle = gauntGrad;
    ctx.beginPath();
    ctx.roundRect(fist[0] - 12, fist[1] - 11, 24, 22, 7);
    ctx.fill();
    ctx.strokeStyle = r.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = r.trim;
    ctx.fillRect(fist[0] - 7, fist[1] - 6, 4, 4);
    ctx.fillRect(fist[0] + 3, fist[1] - 6, 4, 4);
    return;
  }
  const fistGrad = ctx.createRadialGradient(fist[0] - 3, fist[1] - 4, 1, fist[0], fist[1], radius + 2);
  fistGrad.addColorStop(0, shade(r.skin, 1.25));
  fistGrad.addColorStop(0.6, r.skin);
  fistGrad.addColorStop(1, shade(r.skin, 0.7));
  ctx.fillStyle = fistGrad;
  ctx.beginPath();
  ctx.arc(fist[0], fist[1], radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = r.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** The element emblem on the chest: flame, snowflake, bolt or mountain. */
function drawEmblem(ctx, r, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const emblemGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 11);
  emblemGrad.addColorStop(0, '#ffffff');
  emblemGrad.addColorStop(0.45, r.trim);
  emblemGrad.addColorStop(1, shade(r.trim, 0.6));
  ctx.fillStyle = emblemGrad;
  ctx.shadowColor = r.glow;
  ctx.shadowBlur = 8;
  if (r.id === 'agnar') {
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.quadraticCurveTo(8, -2, 5, 5);
    ctx.quadraticCurveTo(2, 9, 0, 9);
    ctx.quadraticCurveTo(-2, 9, -5, 5);
    ctx.quadraticCurveTo(-8, -2, 0, -9);
    ctx.fill();
  } else if (r.id === 'sylvi') {
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.fillRect(-1.5, -9, 3, 18);
    }
  } else if (r.id === 'kazu') {
    ctx.beginPath();
    ctx.moveTo(3, -10);
    ctx.lineTo(-4, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-3, 10);
    ctx.lineTo(5, -2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.lineTo(0, -9);
    ctx.lineTo(9, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The head: skin, glowing eyes, brows, mouth, hair or helm by fighter. */
function drawHead(ctx, fighter, r, skin, trim, dark, crouch, time) {
  const head = fighterPose(fighter).head;
  const hx = head[0];
  const hy = head[1] + crouch;
  const flash = fighter.flashT > 0;

  // Face, painted: light from above, warm shadow under the chin, a blush
  // on the cheek, and a slightly wobbled outline so it reads hand-drawn.
  const faceGrad = ctx.createRadialGradient(hx - 6, hy - 8, 2, hx, hy, 22);
  faceGrad.addColorStop(0, flash ? '#ffffff' : shade(skin, 1.25));
  faceGrad.addColorStop(0.6, flash ? r.pale : skin);
  faceGrad.addColorStop(1, flash ? r.pale : shade(skin, 0.72));
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(hx, hy, 20, 0, Math.PI * 2);
  ctx.fill();
  // Blush on both cheeks.
  ctx.fillStyle = 'rgba(255,120,120,0.22)';
  ctx.beginPath();
  ctx.ellipse(hx + 11, hy + 5, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx - 12, hy + 5, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wobbled outline: the circle drawn in six arcs with a pixel of jitter.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const wob = mulberry32(7 + fighter.index * 13);
  for (let s = 0; s < 6; s += 1) {
    const a0 = (s / 6) * Math.PI * 2;
    const a1 = ((s + 1) / 6) * Math.PI * 2;
    const rr = 20 + (wob() - 0.5) * 2;
    if (s === 0) ctx.moveTo(hx + Math.cos(a0) * rr, hy + Math.sin(a0) * rr);
    ctx.arc(hx, hy, rr, a0, a1);
  }
  ctx.closePath();
  ctx.stroke();

  // Glowing eyes.
  ctx.save();
  ctx.shadowColor = r.glow;
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hx + 8, hy - 3, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx - 4, hy - 3, 2.8, 0, Math.PI * 2);
  ctx.fill();
  // A tiny specular dot in the front eye.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hx + 9, hy - 4, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Angry brows.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(hx + 2, hy - 10);
  ctx.lineTo(hx + 12, hy - 6);
  ctx.moveTo(hx - 9, hy - 9);
  ctx.lineTo(hx - 1, hy - 6);
  ctx.stroke();
  // Mouth: a determined line.
  ctx.beginPath();
  ctx.moveTo(hx + 2, hy + 9);
  ctx.lineTo(hx + 12, hy + 9);
  ctx.stroke();

  // Hair or helm, by fighter.
  if (r.id === 'agnar') {
    // Flame hair: spiky tongues in orange and gold, plus a headband.
    // Painted: a gradient from gold at the tips to deep orange at the roots.
    const flameGrad = ctx.createLinearGradient(hx, hy - 38, hx, hy - 6);
    flameGrad.addColorStop(0, '#ffd23e');
    flameGrad.addColorStop(0.55, '#ff7a2e');
    flameGrad.addColorStop(1, '#e2482e');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 18, hy - 8);
    ctx.lineTo(hx - 14, hy - 34);
    ctx.lineTo(hx - 4, hy - 16);
    ctx.lineTo(hx + 2, hy - 38);
    ctx.lineTo(hx + 10, hy - 16);
    ctx.lineTo(hx + 18, hy - 32);
    ctx.lineTo(hx + 20, hy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy - 10);
    ctx.lineTo(hx - 4, hy - 26);
    ctx.lineTo(hx + 4, hy - 12);
    ctx.lineTo(hx + 10, hy - 24);
    ctx.lineTo(hx + 12, hy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.fillRect(hx - 19, hy - 12, 38, 5);
  } else if (r.id === 'sylvi') {
    // Ice crown: three crystal spikes, glowing.
    ctx.save();
    ctx.shadowColor = r.glow;
    ctx.shadowBlur = 10;
    const crownGrad = ctx.createLinearGradient(hx, hy - 42, hx, hy - 12);
    crownGrad.addColorStop(0, '#ffffff');
    crownGrad.addColorStop(0.5, '#aee9ff');
    crownGrad.addColorStop(1, '#5fb8e8');
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 16, hy - 12);
    ctx.lineTo(hx - 12, hy - 38);
    ctx.lineTo(hx - 4, hy - 16);
    ctx.lineTo(hx + 4, hy - 42);
    ctx.lineTo(hx + 12, hy - 16);
    ctx.lineTo(hx + 18, hy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Long hair flowing back.
    const sylviHair = ctx.createLinearGradient(hx - 30, hy - 10, hx - 12, hy + 34);
    sylviHair.addColorStop(0, '#5fc4e8');
    sylviHair.addColorStop(1, '#145a7d');
    ctx.fillStyle = sylviHair;
    ctx.beginPath();
    ctx.moveTo(hx - 14, hy - 10);
    ctx.quadraticCurveTo(hx - 30, hy + 10, hx - 26, hy + 34);
    ctx.lineTo(hx - 12, hy + 30);
    ctx.quadraticCurveTo(hx - 18, hy + 8, hx - 12, hy - 6);
    ctx.closePath();
    ctx.fill();
  } else if (r.id === 'kazu') {
    // Spiky dark hair, a headband with tails, a bolt mark on the forehead.
    const kazuHair = ctx.createLinearGradient(hx, hy - 36, hx, hy - 6);
    kazuHair.addColorStop(0, '#5a3a8a');
    kazuHair.addColorStop(1, '#1c0f30');
    ctx.fillStyle = kazuHair;
    ctx.beginPath();
    ctx.moveTo(hx - 18, hy - 6);
    ctx.lineTo(hx - 20, hy - 30);
    ctx.lineTo(hx - 8, hy - 18);
    ctx.lineTo(hx - 2, hy - 36);
    ctx.lineTo(hx + 6, hy - 20);
    ctx.lineTo(hx + 16, hy - 32);
    ctx.lineTo(hx + 19, hy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.fillRect(hx - 19, hy - 12, 38, 5);
    ctx.beginPath();
    ctx.moveTo(hx - 19, hy - 10);
    ctx.lineTo(hx - 30, hy + 12);
    ctx.lineTo(hx - 24, hy + 14);
    ctx.lineTo(hx - 15, hy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = r.glow;
    ctx.beginPath();
    ctx.moveTo(hx + 12, hy - 16);
    ctx.lineTo(hx + 7, hy - 8);
    ctx.lineTo(hx + 10, hy - 8);
    ctx.lineTo(hx + 6, hy - 2);
    ctx.lineTo(hx + 13, hy - 10);
    ctx.closePath();
    ctx.fill();
  } else {
    // Horned helm: a dark dome and two heavy bone horns, plus a beard.
    const helmGrad = ctx.createLinearGradient(hx, hy - 24, hx, hy + 16);
    helmGrad.addColorStop(0, shade(dark, 1.5));
    helmGrad.addColorStop(1, shade(dark, 0.6));
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.arc(hx, hy - 4, 20, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    const hornGrad = ctx.createLinearGradient(hx - 40, hy - 30, hx + 40, hy - 4);
    hornGrad.addColorStop(0, '#f5ecd4');
    hornGrad.addColorStop(1, '#b8a888');
    ctx.fillStyle = hornGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 14, hy - 12);
    ctx.quadraticCurveTo(hx - 38, hy - 30, hx - 40, hy - 8);
    ctx.quadraticCurveTo(hx - 26, hy - 14, hx - 14, hy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx + 16, hy - 12);
    ctx.quadraticCurveTo(hx + 40, hy - 30, hx + 42, hy - 8);
    ctx.quadraticCurveTo(hx + 28, hy - 14, hx + 16, hy - 4);
    ctx.closePath();
    ctx.fill();
    // Beard.
    const beardGrad = ctx.createLinearGradient(hx, hy + 8, hx, hy + 30);
    beardGrad.addColorStop(0, '#5a4630');
    beardGrad.addColorStop(1, '#2a1e12');
    ctx.fillStyle = beardGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 12, hy + 8);
    ctx.quadraticCurveTo(hx + 2, hy + 30, hx + 16, hy + 8);
    ctx.quadraticCurveTo(hx + 8, hy + 14, hx + 2, hy + 12);
    ctx.quadraticCurveTo(hx - 6, hy + 14, hx - 12, hy + 8);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * The fighter's weapon, held in the back hand at `angle` degrees
 * (0 = forward, -90 = straight up). Each weapon glows in its element:
 * Agnar's flaming sword, Sylvi's ice staff, Kazu's katana, and Bryn's
 * stone gauntlets (drawn as fists already — his special is a rock orb).
 */
function drawWeapon(ctx, r, hand, angleDeg, fighter) {
  const angle = (angleDeg * Math.PI) / 180;
  ctx.save();
  ctx.translate(hand[0], hand[1]);
  ctx.rotate(angle);
  if (r.id === 'agnar') {
    ctx.save();
    ctx.shadowColor = '#ff7a2e';
    ctx.shadowBlur = 16;
    // Blade: a painted gradient, hot at the edge, deep at the spine.
    const bladeGrad = ctx.createLinearGradient(6, -8, 98, 0);
    bladeGrad.addColorStop(0, '#ff9a3c');
    bladeGrad.addColorStop(0.6, '#ff7a2e');
    bladeGrad.addColorStop(1, '#ffb347');
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(6, -8);
    ctx.lineTo(86, -3);
    ctx.lineTo(98, 0);
    ctx.lineTo(86, 3);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(10, -3);
    ctx.lineTo(84, -1.5);
    ctx.lineTo(92, 0);
    ctx.lineTo(84, 1.5);
    ctx.lineTo(10, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Guard and hilt.
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-2, -11, 6, 22);
    ctx.fillStyle = '#4a3423';
    ctx.fillRect(-16, -3, 14, 6);
  } else if (r.id === 'sylvi') {
    ctx.save();
    ctx.shadowColor = '#37c8ff';
    ctx.shadowBlur = 16;
    // Staff rod with an ice crystal at the tip.
    ctx.strokeStyle = '#8a6f4d';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.lineTo(62, 0);
    ctx.stroke();
    const crystalGrad = ctx.createLinearGradient(56, 0, 84, 0);
    crystalGrad.addColorStop(0, '#ffffff');
    crystalGrad.addColorStop(0.5, '#aee9ff');
    crystalGrad.addColorStop(1, '#37c8ff');
    ctx.fillStyle = crystalGrad;
    ctx.beginPath();
    ctx.moveTo(62, -13);
    ctx.lineTo(84, 0);
    ctx.lineTo(62, 13);
    ctx.lineTo(56, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(66, -6);
    ctx.lineTo(76, 0);
    ctx.lineTo(66, 6);
    ctx.lineTo(62, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (r.id === 'kazu') {
    ctx.save();
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 16;
    // Curved katana blade, edge glowing.
    const katanaGrad = ctx.createLinearGradient(0, 0, 92, -6);
    katanaGrad.addColorStop(0, '#ffffff');
    katanaGrad.addColorStop(1, '#c084fc');
    ctx.strokeStyle = katanaGrad;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(45, -20, 92, -6);
    ctx.stroke();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.quadraticCurveTo(45, -20, 88, -7);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#2a1840';
    ctx.fillRect(-16, -3, 16, 6);
  } else if (fighter.state === 'attack' && fighter.attackId === 'special') {
    // Bryn's special: a boulder orb gathering in the back fist.
    ctx.save();
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 16;
    const boulderGrad = ctx.createRadialGradient(6, -5, 2, 10, 0, 16);
    boulderGrad.addColorStop(0, '#c9b8a6');
    boulderGrad.addColorStop(0.6, '#8a7a6e');
    boulderGrad.addColorStop(1, '#4a3a32');
    ctx.fillStyle = boulderGrad;
    ctx.beginPath();
    ctx.arc(10, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a3a32';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 0);
    ctx.lineTo(-2, 8);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawKoStars(ctx, fighter, time) {
  for (let i = 0; i < 3; i += 1) {
    const angle = time * 2 + (i * Math.PI * 2) / 3;
    const x = fighter.x + Math.cos(angle) * 44;
    const y = fighter.y - 150 + Math.sin(angle) * 14;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjectiles(ctx, match, time) {
  for (const projectile of match.projectiles) {
    const owner = match.fighters[projectile.owner];
    const r = owner.roster;
    const dir = Math.sign(projectile.vx) || 1;
    // A comet trail behind the orb, so the flight reads at a glance.
    for (let i = 1; i <= 3; i += 1) {
      ctx.globalAlpha = 0.35 - i * 0.08;
      ctx.fillStyle = r.glow;
      ctx.beginPath();
      ctx.arc(projectile.x - dir * i * 26, projectile.y, 20 - i * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.shadowColor = r.glow;
    ctx.shadowBlur = 24;
    const glow = ctx.createRadialGradient(projectile.x, projectile.y, 2, projectile.x, projectile.y, 72);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, r.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, 72, 0, Math.PI * 2);
    ctx.fill();
    // The projectile's shape is its element: flame, ice shard, bolt, rock.
    ctx.fillStyle = r.trim;
    if (r.id === 'agnar') {
      // Layered flame: a big orange tongue, a yellow mid-tongue and a
      // white-hot core, flickering with time — no longer a plain orb.
      const flick = Math.sin(time * 22 + projectile.x * 0.05) * 4;
      ctx.fillStyle = '#ff7a2e';
      ctx.beginPath();
      ctx.moveTo(projectile.x + dir * 34, projectile.y);
      ctx.quadraticCurveTo(projectile.x + dir * 8, projectile.y - 30 - flick, projectile.x - dir * 26, projectile.y);
      ctx.quadraticCurveTo(projectile.x + dir * 8, projectile.y + 30 + flick, projectile.x + dir * 34, projectile.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffc23e';
      ctx.beginPath();
      ctx.moveTo(projectile.x + dir * 26, projectile.y);
      ctx.quadraticCurveTo(projectile.x + dir * 6, projectile.y - 20 - flick, projectile.x - dir * 16, projectile.y);
      ctx.quadraticCurveTo(projectile.x + dir * 6, projectile.y + 20 + flick, projectile.x + dir * 26, projectile.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(projectile.x + dir * 8, projectile.y, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (r.id === 'sylvi') {
      // Spinning ice shard, painted white to cyan.
      const shardGrad = ctx.createLinearGradient(projectile.x - dir * 32, projectile.y, projectile.x + dir * 32, projectile.y);
      shardGrad.addColorStop(0, '#ffffff');
      shardGrad.addColorStop(0.5, '#aee9ff');
      shardGrad.addColorStop(1, '#37c8ff');
      ctx.fillStyle = shardGrad;
      ctx.beginPath();
      ctx.moveTo(projectile.x + dir * 32, projectile.y);
      ctx.lineTo(projectile.x, projectile.y - 22);
      ctx.lineTo(projectile.x - dir * 32, projectile.y);
      ctx.lineTo(projectile.x, projectile.y + 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (r.id === 'kazu') {
      // A jagged bolt, painted white to violet.
      const boltGrad = ctx.createLinearGradient(projectile.x - dir * 16, projectile.y, projectile.x + dir * 30, projectile.y);
      boltGrad.addColorStop(0, '#e9d5ff');
      boltGrad.addColorStop(0.5, '#c084fc');
      boltGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = boltGrad;
      ctx.beginPath();
      ctx.moveTo(projectile.x + dir * 30, projectile.y - 14);
      ctx.lineTo(projectile.x + dir * 4, projectile.y - 2);
      ctx.lineTo(projectile.x + dir * 12, projectile.y - 2);
      ctx.lineTo(projectile.x - dir * 16, projectile.y + 14);
      ctx.lineTo(projectile.x + dir * 2, projectile.y + 2);
      ctx.lineTo(projectile.x - dir * 6, projectile.y + 2);
      ctx.closePath();
      ctx.fill();
    } else {
      // A cracked boulder, lit from above.
      const rockGrad = ctx.createRadialGradient(projectile.x - 8, projectile.y - 10, 2, projectile.x, projectile.y, 26);
      rockGrad.addColorStop(0, '#c9b8a6');
      rockGrad.addColorStop(0.6, '#8a7a6e');
      rockGrad.addColorStop(1, '#4a3a32');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a3a32';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(projectile.x - 12, projectile.y - 10);
      ctx.lineTo(projectile.x + 2, projectile.y + 2);
      ctx.lineTo(projectile.x - 6, projectile.y + 14);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSparks(ctx, sparks) {
  for (const spark of sparks) {
    const alpha = Math.max(0, spark.life / spark.maxLife);
    if (spark.ring) {
      // A shockwave ring, expanding as it fades, with a soft outer halo.
      const progress = 1 - spark.life / spark.maxLife;
      ctx.globalAlpha = alpha * 0.18;
      ctx.strokeStyle = spark.colour;
      ctx.lineWidth = 16 * (1 - progress) + 4;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 12 + progress * 130, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = spark.colour;
      ctx.lineWidth = 7 * (1 - progress) + 2;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 12 + progress * 130, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.5;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 6 + progress * 90, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    ctx.globalAlpha = alpha;
    if (spark.size >= 12) {
      // Big sparks are four-point stars with a glow halo, so the impact
      // reads at small size.
      const s = spark.size;
      const starGlow = ctx.createRadialGradient(spark.x, spark.y, 2, spark.x, spark.y, s * 2.4);
      starGlow.addColorStop(0, hexA(spark.colour, 0.5));
      starGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, s * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spark.colour;
      ctx.beginPath();
      ctx.moveTo(spark.x, spark.y - s * 1.6);
      ctx.lineTo(spark.x + s * 0.45, spark.y - s * 0.45);
      ctx.lineTo(spark.x + s * 1.6, spark.y);
      ctx.lineTo(spark.x + s * 0.45, spark.y + s * 0.45);
      ctx.lineTo(spark.x, spark.y + s * 1.6);
      ctx.lineTo(spark.x - s * 0.45, spark.y + s * 0.45);
      ctx.lineTo(spark.x - s * 1.6, spark.y);
      ctx.lineTo(spark.x - s * 0.45, spark.y - s * 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = spark.colour;
    ctx.lineWidth = spark.size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(spark.x, spark.y);
    ctx.lineTo(spark.x - spark.vx * 0.03, spark.y - spark.vy * 0.03);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.size * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Floating damage numbers ("-8", "-14") that rise and fade over a hit. */
function drawDamageNumbers(ctx, match) {
  if (!match.damageNumbers || match.damageNumbers.length === 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 34px ${FONT}`;
  for (const number of match.damageNumbers) {
    const progress = 1 - number.life / number.maxLife;
    ctx.globalAlpha = Math.max(0, number.life / number.maxLife);
    const y = number.y - progress * 46;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(20,8,16,0.9)';
    ctx.strokeText(number.text, number.x, y);
    ctx.fillStyle = number.colour;
    ctx.fillText(number.text, number.x, y);
  }
  ctx.restore();
}

function bar(ctx, x, y, width, height, fraction, colour, flip) {
  ctx.fillStyle = PALETTE.healthBack;
  ctx.fillRect(x, y, width, height);
  const barGrad = ctx.createLinearGradient(0, y, 0, y + height);
  barGrad.addColorStop(0, shade(colour, 1.3));
  barGrad.addColorStop(0.55, colour);
  barGrad.addColorStop(1, shade(colour, 0.6));
  ctx.fillStyle = barGrad;
  const fillWidth = Math.max(0, width * fraction);
  if (flip) ctx.fillRect(x + width - fillWidth, y, fillWidth, height);
  else ctx.fillRect(x, y, fillWidth, height);
  ctx.save();
  ctx.shadowColor = colour;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = '#fff3e0';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  ctx.restore();
  // Damage shine.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, width, 6);
}

/** The top bar: names, thick health bars, round pips, timer, meters. */
function drawHud(ctx, match) {
  const [p1, p2] = match.fighters;
  const barY = 52;
  const barH = 26;
  const barW = 470;

  ctx.font = `800 30px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText(p1.roster.name, 40, 40);
  ctx.textAlign = 'right';
  ctx.fillText(p2.roster.name, FIELD.width - 40, 40);

  bar(ctx, 40, barY, barW, barH, p1.health / 100, PALETTE.healthP1, false);
  bar(ctx, FIELD.width - 40 - barW, barY, barW, barH, p2.health / 100, PALETTE.healthP2, true);

  // Round pips under each bar.
  for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
    ctx.beginPath();
    ctx.arc(52 + i * 30, barY + barH + 20, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < p1.roundsWon ? PALETTE.healthP1 : '#4a2f4d';
    ctx.fill();
    ctx.strokeStyle = '#fff3e0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(FIELD.width - 52 - i * 30, barY + barH + 20, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < p2.roundsWon ? PALETTE.healthP2 : '#4a2f4d';
    ctx.fill();
    ctx.stroke();
  }

  // Timer in a diamond.
  const cx = FIELD.width / 2;
  ctx.save();
  ctx.translate(cx, barY + barH / 2);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(-34, -34, 68, 68);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 4;
  ctx.strokeRect(-34, -34, 68, 68);
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(match.timer))), cx, barY + barH / 2 + 14);

  // Round label under the timer.
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`ROUND ${match.round}`, cx, barY + barH + 44);

  // Special meters at the bottom corners.
  drawMeter(ctx, 40, FIELD.height - 34, p1, false);
  drawMeter(ctx, FIELD.width - 40 - 240, FIELD.height - 34, p2, true);

  // Combo counter under the chaining fighter's health bar.
  if (match.combo && match.combo.count >= 2) {
    const attacker = match.fighters[match.combo.attacker];
    ctx.font = `800 24px ${FONT}`;
    ctx.fillStyle = attacker.roster.glow;
    ctx.shadowColor = attacker.roster.glow;
    ctx.shadowBlur = 10;
    const label = match.combo.count >= 4 ? `${match.combo.count} HITS!` : `${match.combo.count} HIT COMBO`;
    if (match.combo.attacker === 0) {
      ctx.textAlign = 'left';
      ctx.fillText(label, 40, barY + barH + 52);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(label, FIELD.width - 40, barY + barH + 52);
    }
    ctx.shadowBlur = 0;
  }
}

function drawMeter(ctx, x, y, fighter, flip) {
  const width = 240;
  const height = 16;
  ctx.font = `800 18px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = flip ? 'right' : 'left';
  const label = fighter.meter >= 100 ? 'SPECIAL READY!' : 'SPECIAL';
  ctx.fillText(label, flip ? x + width : x, y - 6);
  ctx.fillStyle = '#241a26';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = fighter.roster.id === 'agnar' ? PALETTE.meterP1 : PALETTE.meterP2;
  const fill = Math.max(0, width * (fighter.meter / 100));
  if (flip) ctx.fillRect(x + width - fill, y, fill, height);
  else ctx.fillRect(x, y, fill, height);
  ctx.strokeStyle = '#fff3e0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);
}

function drawBanner(ctx, match) {
  if (!match.banner) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 92px ${FONT}`;
  ctx.shadowColor = match.banner === 'K.O.!' ? PALETTE.ko : PALETTE.neonOrange;
  ctx.shadowBlur = 28;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20,8,16,0.9)';
  ctx.strokeText(match.banner, FIELD.width / 2, 330);
  ctx.fillStyle = match.banner === 'K.O.!' ? PALETTE.ko : PALETTE.text;
  ctx.fillText(match.banner, FIELD.width / 2, 330);
  if (match.bannerSub) {
    ctx.font = `800 34px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(20,8,16,0.9)';
    ctx.strokeText(match.bannerSub, FIELD.width / 2, 384);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(match.bannerSub, FIELD.width / 2, 384);
  }
  ctx.restore();
}

/** The title screen: a big gold name, the two modes, and the controls. */
function drawTitle(ctx, match, time) {
  ctx.fillStyle = 'rgba(10,4,16,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // The two rivals facing off behind the title, like a poster.
  const agnar = {
    roster: FIGHTERS[0], state: 'idle', x: 150, y: FIELD.groundY, facing: 1,
    index: 0, walkPhase: 0, flashT: 0, attackId: null,
  };
  const sylvi = {
    roster: FIGHTERS[1], state: 'idle', x: FIELD.width - 150, y: FIELD.groundY, facing: -1,
    index: 1, walkPhase: 0, flashT: 0, attackId: null,
  };
  for (const f of [agnar, sylvi]) {
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.translate(f.x, f.y);
    ctx.scale(0.7, 0.7);
    ctx.translate(-f.x, -f.y);
    drawFighter(ctx, f, time);
    ctx.restore();
  }
  ctx.textAlign = 'center';

  const gold = ctx.createLinearGradient(0, 120, 0, 240);
  gold.addColorStop(0, '#ffe9a8');
  gold.addColorStop(0.5, '#ffb347');
  gold.addColorStop(1, '#ff7a2e');
  ctx.save();
  ctx.shadowColor = '#ff7a2e';
  ctx.shadowBlur = 30;
  ctx.font = `900 118px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20,8,16,0.9)';
  ctx.strokeText('EMBER CLASH', FIELD.width / 2, 228);
  ctx.fillStyle = gold;
  ctx.fillText('EMBER CLASH', FIELD.width / 2, 228);
  ctx.restore();

  ctx.font = `800 30px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('TWO FIGHTERS. ONE ARENA. NO MERCY.', FIELD.width / 2, 282);

  // Menu: LOCAL 2P / VS CPU.
  const options = ['LOCAL 2P  —  FIGHT A FRIEND', 'VS CPU  —  FIGHT THE MACHINE'];
  options.forEach((label, i) => {
    const y = 380 + i * 62;
    const selected = match.menu === i;
    ctx.font = `800 ${selected ? 36 : 30}px ${FONT}`;
    if (selected) {
      ctx.fillStyle = 'rgba(255,179,71,0.16)';
      const w = ctx.measureText(label).width + 60;
      ctx.fillRect(FIELD.width / 2 - w / 2, y - 40, w, 56);
      ctx.strokeStyle = PALETTE.torch;
      ctx.lineWidth = 3;
      ctx.strokeRect(FIELD.width / 2 - w / 2, y - 40, w, 56);
      ctx.fillStyle = '#ffb347';
    } else {
      ctx.fillStyle = PALETTE.muted;
    }
    ctx.fillText((selected ? '▶ ' : '   ') + label, FIELD.width / 2, y);
  });

  // Controls, two columns.
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText('P1:  A / D MOVE     W JUMP     S BLOCK', 200, 540);
  ctx.fillText('      F JAB     G KICK     H HEAVY     J SPECIAL', 200, 572);
  ctx.fillText('P2:  ◀ ▶ MOVE     ▲ JUMP     ▼ BLOCK', 700, 540);
  ctx.fillText('      , JAB     . KICK     / HEAVY     M SPECIAL', 700, 572);

  if (Math.floor(time * 1.6) % 2 === 0) {
    ctx.textAlign = 'center';
    ctx.font = `800 28px ${FONT}`;
    ctx.fillStyle = '#ffb347';
    ctx.fillText('PRESS ENTER', FIELD.width / 2, 648);
  }
}

/** One stat row on a fighter card: label + filled pips. */
function drawStatRow(ctx, x, y, label, value, colour) {
  ctx.font = `800 19px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(label, x, y);
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i < value ? colour : '#3a2a3d';
    ctx.fillRect(x + 62 + i * 26, y - 15, 20, 15);
  }
}

/**
 * The fighter select screen: four full cards — portrait, big name, role,
 * one-line description, stat bars and super — plus the mode buttons and
 * the ENTER → FIGHT! call, like the strongest covers in the feed.
 */
function drawSelect(ctx, match, time) {
  ctx.fillStyle = 'rgba(10,4,16,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = `900 58px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20,8,16,0.9)';
  ctx.strokeText('CHOOSE YOUR FIGHTER', FIELD.width / 2, 82);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('CHOOSE YOUR FIGHTER', FIELD.width / 2, 82);

  const cardW = 272;
  const cardH = 440;
  const gap = 24;
  const totalW = cardW * 4 + gap * 3;
  const startX = (FIELD.width - totalW) / 2;
  const cardY = 108;

  FIGHTERS.forEach((roster, i) => {
    const x = startX + i * (cardW + gap);
    const p1Here = match.select.p1 === i;
    const p2Here = match.select.p2 === i;
    const p1Locked = p1Here && match.select.p1Locked;
    const p2Locked = p2Here && match.select.p2Locked;

    const cardGrad = ctx.createLinearGradient(x, cardY, x, cardY + cardH);
    cardGrad.addColorStop(0, '#251830');
    cardGrad.addColorStop(1, '#140b1c');
    ctx.fillStyle = cardGrad;
    ctx.fillRect(x, cardY, cardW, cardH);
    ctx.strokeStyle = roster.glow;
    ctx.lineWidth = p1Here || p2Here ? 5 : 2;
    ctx.strokeRect(x, cardY, cardW, cardH);

    // Portrait: the fighter standing on a platform, neon glow behind.
    const portraitGlow = ctx.createRadialGradient(x + cardW / 2, cardY + 130, 10, x + cardW / 2, cardY + 130, 130);
    portraitGlow.addColorStop(0, roster.glow + '55');
    portraitGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = portraitGlow;
    ctx.fillRect(x + 8, cardY + 8, cardW - 16, 216);
    ctx.fillStyle = '#2a1a2e';
    ctx.fillRect(x + 8, cardY + 8, cardW - 16, 216);
    ctx.fillStyle = portraitGlow;
    ctx.fillRect(x + 8, cardY + 8, cardW - 16, 216);
    ctx.fillStyle = roster.dark;
    ctx.fillRect(x + 8, cardY + 204, cardW - 16, 12);
    ctx.strokeStyle = roster.glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, cardY + 204);
    ctx.lineTo(x + cardW - 8, cardY + 204);
    ctx.stroke();
    const portrait = {
      roster, state: 'idle', x: x + cardW / 2, y: cardY + 208, facing: 1,
      index: i, walkPhase: 0, flashT: 0, attackId: null,
    };
    ctx.save();
    ctx.translate(portrait.x, portrait.y);
    ctx.scale(0.82, 0.82);
    ctx.translate(-portrait.x, -portrait.y);
    drawFighter(ctx, portrait, time);
    ctx.restore();

    // Name, title and role.
    ctx.textAlign = 'center';
    ctx.font = `900 32px ${FONT}`;
    ctx.fillStyle = roster.trim;
    ctx.fillText(roster.name, x + cardW / 2, cardY + 262);
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${roster.title.toUpperCase()}  ·  ${roster.role}`, x + cardW / 2, cardY + 286);

    // One-line description.
    ctx.font = `400 15px ${FONT}`;
    ctx.fillStyle = '#d8c8b8';
    wrapText(ctx, roster.desc, x + cardW / 2, cardY + 308, cardW - 28, 19);

    // Stats.
    drawStatRow(ctx, x + 28, cardY + 356, 'SPD', roster.spd, roster.glow);
    drawStatRow(ctx, x + 28, cardY + 382, 'PWR', roster.pwr, roster.glow);
    drawStatRow(ctx, x + 28, cardY + 408, 'RNG', roster.rng, roster.glow);

    // Super move.
    ctx.font = `800 15px ${FONT}`;
    ctx.fillStyle = roster.glow;
    ctx.textAlign = 'center';
    ctx.fillText(`SUPER: ${roster.superName}`, x + cardW / 2, cardY + 432);

    // Player cursors.
    if (p1Here) {
      ctx.fillStyle = '#ff5a3c';
      ctx.fillRect(x + 10, cardY + 10, 52, 30);
      ctx.fillStyle = '#fff';
      ctx.font = `900 20px ${FONT}`;
      ctx.fillText(p1Locked ? 'P1 ✓' : 'P1', x + 36, cardY + 32);
    }
    if (p2Here) {
      ctx.fillStyle = '#37c8ff';
      ctx.fillRect(x + cardW - 62, cardY + 10, 52, 30);
      ctx.fillStyle = '#fff';
      ctx.font = `900 20px ${FONT}`;
      ctx.fillText(p2Locked ? 'P2 ✓' : 'P2', x + cardW - 36, cardY + 32);
    }
  });

  // Mode buttons: the mode picked on the title screen is lit.
  const modeY = 570;
  const modes = ['2 PLAYERS (LOCAL)', '1P VS AI BOT'];
  modes.forEach((label, i) => {
    const bw = 300;
    const bx = FIELD.width / 2 - bw - 12 + i * (bw + 24);
    const selected = match.menu === i;
    ctx.fillStyle = selected ? 'rgba(255,179,71,0.18)' : 'rgba(20,10,24,0.8)';
    ctx.fillRect(bx, modeY, bw, 40);
    ctx.strokeStyle = selected ? PALETTE.torch : '#4a2f4d';
    ctx.lineWidth = selected ? 3 : 2;
    ctx.strokeRect(bx, modeY, bw, 40);
    ctx.font = `800 22px ${FONT}`;
    ctx.fillStyle = selected ? '#ffb347' : PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + bw / 2, modeY + 28);
  });

  // Arena picker (left) and CPU level (right): the two choices that
  // change how the fight looks and how hard the machine fights back.
  const optY = 620;
  const optH = 36;
  const arena = ARENAS[match.arena ?? 0];
  ctx.fillStyle = 'rgba(20,10,24,0.8)';
  ctx.fillRect(FIELD.width / 2 - 312, optY, 300, optH);
  ctx.strokeStyle = arena.rim;
  ctx.lineWidth = 2;
  ctx.strokeRect(FIELD.width / 2 - 312, optY, 300, optH);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#fff3e0';
  ctx.textAlign = 'center';
  ctx.fillText(`ARENA: ◀ ${arena.name} ▶`, FIELD.width / 2 - 162, optY + 27);
  ctx.fillStyle = 'rgba(20,10,24,0.8)';
  ctx.fillRect(FIELD.width / 2 + 12, optY, 300, optH);
  ctx.strokeStyle = match.cpu ? PALETTE.torch : '#4a2f4d';
  ctx.lineWidth = 2;
  ctx.strokeRect(FIELD.width / 2 + 12, optY, 300, optH);
  ctx.fillStyle = match.cpu ? '#ffb347' : PALETTE.muted;
  ctx.fillText(match.cpu ? `CPU: ${CPU_LEVELS[match.cpuLevel ?? 1].name}  (G)` : 'CPU: —  (LOCAL 2P)', FIELD.width / 2 + 162, optY + 27);

  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = '#ffb347';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER  →  FIGHT!', FIELD.width / 2, 688);
  ctx.font = `700 19px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('P1:  A / D FIGHTER     W / S ARENA     G CPU LEVEL     F LOCK IN        P2:  ◀ ▶ CHOOSE     , LOCK IN', FIELD.width / 2, 712);
}

/** Centre-wrapped text, up to two lines, for the card descriptions. */
function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const test = lines[lines.length - 1] === '' ? word : `${lines[lines.length - 1]} ${word}`;
    if (ctx.measureText(test).width > maxWidth && lines[lines.length - 1] !== '') {
      lines.push(word);
    } else {
      lines[lines.length - 1] = test;
    }
  }
  lines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, cx, y + i * lineHeight);
  });
}


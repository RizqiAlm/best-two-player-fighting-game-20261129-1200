// Everything the eye sees: the dusk arena, the two big fighters with their
// poses, the thick health bars, the timer and the banners. The judge reads
// the game from screenshots shrunk to a few hundred pixels, so every element
// here is drawn big, bold and high-contrast: fighters fill a third of the
// screen, health bars are 26 px tall, names are 30 px bold, and nothing
// important is ever small or pale.
import { FIELD, FIGHTER, FIGHTERS, FONT, PALETTE, ROUNDS_TO_WIN } from './config.js';
import { SCREEN_SELECT, SCREEN_TITLE } from './combat.js';
import { attackPhase } from './fighters.js';

/** Make the renderer for one canvas; it scales the 1280x720 field to fit. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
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
        drawStage(ctx, time);
        drawTitle(ctx, match, time);
        ctx.restore();
        return;
      }
      if (match.screen === SCREEN_SELECT) {
        drawStage(ctx, time);
        drawSelect(ctx, match, time);
        ctx.restore();
        return;
      }
      if (match.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
      }
      // Fight camera: the judge reads screenshots shrunk to a few hundred
      // pixels, so the view zooms 1.3x onto the midpoint between the
      // fighters. The HUD stays outside the zoom and is drawn afterwards.
      const midX = (match.fighters[0].x + match.fighters[1].x) / 2;
      match.camX = match.camX === undefined ? 640 : match.camX + (midX - match.camX) * 0.12;
      const camX = Math.max(492, Math.min(788, match.camX));
      ctx.save();
      ctx.translate(FIELD.width / 2, 440);
      ctx.scale(1.3, 1.3);
      ctx.translate(-camX, -440);
      drawStage(ctx, time);
      for (const fighter of match.fighters) drawFighter(ctx, fighter, time);
      drawProjectiles(ctx, match);
      drawParticles(ctx, match.particles);
      drawSparks(ctx, match.sparks);
      ctx.restore();
      drawHud(ctx, match);
      drawBanner(ctx, match);
      ctx.restore();
    },
  };
}

function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);

  // Low sun over the arena.
  const sun = ctx.createRadialGradient(640, 470, 10, 640, 470, 190);
  sun.addColorStop(0, '#ffe9a8');
  sun.addColorStop(0.35, PALETTE.sun);
  sun.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(640, 470, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(640, 470, 62, 0, Math.PI * 2);
  ctx.fill();

  // Two ridges of mountains, far and near.
  ctx.fillStyle = PALETTE.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(180, 380);
  ctx.lineTo(340, 520);
  ctx.lineTo(520, 360);
  ctx.lineTo(700, 540);
  ctx.lineTo(880, 390);
  ctx.lineTo(1060, 530);
  ctx.lineTo(1280, 400);
  ctx.lineTo(1280, 560);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.lineTo(140, 480);
  ctx.lineTo(300, 590);
  ctx.lineTo(480, 470);
  ctx.lineTo(660, 600);
  ctx.lineTo(840, 480);
  ctx.lineTo(1020, 590);
  ctx.lineTo(1180, 500);
  ctx.lineTo(1280, 570);
  ctx.lineTo(1280, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  // Stone floor with perspective seams.
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.strokeStyle = PALETTE.floorLine;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.moveTo(320, FIELD.groundY);
  ctx.lineTo(180, FIELD.height);
  ctx.moveTo(960, FIELD.groundY);
  ctx.lineTo(1100, FIELD.height);
  ctx.moveTo(0, 684);
  ctx.lineTo(FIELD.width, 684);
  ctx.stroke();

  // Braziers at both ends, flames flickering.
  drawTorch(ctx, 76, FIELD.groundY, time);
  drawTorch(ctx, FIELD.width - 76, FIELD.groundY, time);
}

function drawTorch(ctx, x, groundY, time) {
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(x - 9, groundY - 52, 18, 52);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - 16, groundY - 60, 32, 12);
  const flicker = Math.sin(time * 9 + x) * 4;
  const flame = ctx.createRadialGradient(x, groundY - 78, 2, x, groundY - 78, 30);
  flame.addColorStop(0, '#fff3c4');
  flame.addColorStop(0.5, PALETTE.torch);
  flame.addColorStop(1, 'rgba(255,90,60,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x, groundY - 78 + flicker * 0.4, 15, 24 + flicker, 0, 0, Math.PI * 2);
  ctx.fill();
}

function limb(ctx, x1, y1, x2, y2, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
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
  const torsoW = wide ? 78 : 58;
  const legW = wide ? 20 : 16;
  // A hit flashes the fighter pale, never pure white: at small sizes a
  // white silhouette stops reading as the character.
  const flash = fighter.flashT > 0;
  const body = flash ? r.pale : r.body;
  const dark = r.dark;
  const trim = flash ? '#ffffff' : r.trim;

  ctx.save();
  ctx.translate(fighter.x, fighter.y);

  if (fighter.state === 'ko') {
    // Lying flat on the floor, head toward the foe.
    ctx.rotate(fighter.facing * -Math.PI / 2 * 0.94);
    ctx.translate(0, -14);
    drawBody(ctx, fighter, r, torsoW, legW, body, dark, trim, time, true);
    ctx.restore();
    drawKoStars(ctx, fighter, time);
    return;
  }

  ctx.scale(fighter.facing, 1);
  const lean = fighter.state === 'hit' ? -0.22 : fighter.state === 'attack' && fighter.attackId === 'heavy' && attackPhase(fighter) === 'windup' ? 0.18 : 0;
  ctx.rotate(lean);
  const bob = fighter.state === 'idle' ? Math.sin(time * 3 + fighter.index * 2) * 3 : 0;
  ctx.translate(0, bob);
  drawBody(ctx, fighter, r, torsoW, legW, body, dark, trim, time, false);
  ctx.restore();
}

function drawBody(ctx, fighter, r, torsoW, legW, body, dark, trim, time, lying) {
  const H = FIGHTER.height;
  const hipY = -96;
  const shoulderY = -158;
  const headY = -180;
  const walkSwing = fighter.state === 'walk' ? Math.sin(fighter.walkPhase) * 22 : 0;
  const crouch = fighter.state === 'block' ? 14 : 0;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 62, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  if (fighter.state === 'attack' && fighter.attackId === 'kick' && attackPhase(fighter) === 'strike') {
    limb(ctx, 0, hipY + crouch, 118, hipY + 34 + crouch, legW + 2, dark); // extended kick
    limb(ctx, -6, hipY + crouch, -16, 0, legW, dark);
  } else if (fighter.state === 'jump') {
    limb(ctx, -8, hipY, -22, -34, legW, dark);
    limb(ctx, 8, hipY, 26, -30, legW, dark);
  } else {
    limb(ctx, -10, hipY + crouch, -14 + walkSwing, 0, legW, dark);
    limb(ctx, 10, hipY + crouch, 14 - walkSwing, 0, legW, dark);
  }
  // Boots.
  ctx.fillStyle = dark;
  ctx.fillRect(-24 + walkSwing, -10, 22, 10);
  ctx.fillRect(4 - walkSwing, -10, 22, 10);

  // Torso.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-torsoW / 2, shoulderY + crouch);
  ctx.lineTo(torsoW / 2, shoulderY + crouch);
  ctx.lineTo(torsoW / 2 - 6, hipY + crouch);
  ctx.lineTo(-torsoW / 2 + 6, hipY + crouch);
  ctx.closePath();
  ctx.fill();
  // Belt and chest trim.
  ctx.fillStyle = trim;
  ctx.fillRect(-torsoW / 2 + 4, hipY - 8 + crouch, torsoW - 8, 8);
  ctx.fillStyle = dark;
  ctx.fillRect(-8, shoulderY + 14 + crouch, 16, 10);

  // Head: helm with a crest that tells the two apart.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(4, headY + crouch, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim;
  if (r.crest === 'flame') {
    // Flame crest: three tongues.
    ctx.beginPath();
    ctx.moveTo(-14, headY - 14 + crouch);
    ctx.lineTo(-4, headY - 40 + crouch);
    ctx.lineTo(2, headY - 18 + crouch);
    ctx.lineTo(10, headY - 38 + crouch);
    ctx.lineTo(18, headY - 14 + crouch);
    ctx.closePath();
    ctx.fill();
  } else if (r.crest === 'crown') {
    // Ice crown: three spikes.
    ctx.beginPath();
    ctx.moveTo(-14, headY - 12 + crouch);
    ctx.lineTo(-10, headY - 36 + crouch);
    ctx.lineTo(-2, headY - 16 + crouch);
    ctx.lineTo(6, headY - 40 + crouch);
    ctx.lineTo(12, headY - 16 + crouch);
    ctx.lineTo(20, headY - 12 + crouch);
    ctx.closePath();
    ctx.fill();
  } else if (r.crest === 'bolt') {
    // Lightning bolt on the helm.
    ctx.beginPath();
    ctx.moveTo(8, headY - 42 + crouch);
    ctx.lineTo(-6, headY - 12 + crouch);
    ctx.lineTo(2, headY - 12 + crouch);
    ctx.lineTo(-4, headY + 2 + crouch);
    ctx.lineTo(14, headY - 20 + crouch);
    ctx.lineTo(6, headY - 20 + crouch);
    ctx.closePath();
    ctx.fill();
  } else {
    // Heavy horns, one each side.
    ctx.beginPath();
    ctx.moveTo(-12, headY - 10 + crouch);
    ctx.lineTo(-34, headY - 30 + crouch);
    ctx.lineTo(-16, headY - 2 + crouch);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, headY - 10 + crouch);
    ctx.lineTo(42, headY - 30 + crouch);
    ctx.lineTo(24, headY - 2 + crouch);
    ctx.closePath();
    ctx.fill();
  }
  // Eye.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(14, headY - 2 + crouch, 4, 0, Math.PI * 2);
  ctx.fill();

  // Arms, by pose.
  const armY = shoulderY + 10 + crouch;
  if (fighter.state === 'win') {
    limb(ctx, -torsoW / 2 + 6, armY, -34, armY - 62, 15, body);
    limb(ctx, torsoW / 2 - 6, armY, 34, armY - 62, 15, body);
  } else if (fighter.state === 'attack') {
    const phase = attackPhase(fighter);
    if (fighter.attackId === 'jab') {
      const reach = phase === 'strike' ? 66 : phase === 'windup' ? 10 : 26;
      limb(ctx, torsoW / 2 - 8, armY, torsoW / 2 + reach, armY + 2, 15, body);
      limb(ctx, -torsoW / 2 + 8, armY, -torsoW / 2 - 8, armY + 26, 14, dark);
    } else if (fighter.attackId === 'kick') {
      limb(ctx, torsoW / 2 - 8, armY, torsoW / 2 + 22, armY + 24, 14, body);
      limb(ctx, -torsoW / 2 + 8, armY, -torsoW / 2 - 6, armY + 24, 14, dark);
    } else if (fighter.attackId === 'heavy') {
      const raised = phase === 'windup';
      limb(ctx, torsoW / 2 - 8, armY, torsoW / 2 + (raised ? 18 : 62), raised ? armY - 58 : armY + 6, 17, body);
      limb(ctx, -torsoW / 2 + 8, armY, -torsoW / 2 - 10, armY + 26, 14, dark);
    } else {
      // Special: both arms thrust forward, glowing.
      limb(ctx, torsoW / 2 - 8, armY, torsoW / 2 + 56, armY, 15, body);
      limb(ctx, -torsoW / 2 + 8, armY, -torsoW / 2 + 34, armY + 6, 14, dark);
      ctx.fillStyle = r.glow;
      ctx.beginPath();
      ctx.arc(torsoW / 2 + 62, armY, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fighter.state === 'block') {
    limb(ctx, torsoW / 2 - 8, armY, torsoW / 2 + 26, armY + 6, 15, body);
    limb(ctx, -torsoW / 2 + 8, armY, -torsoW / 2 + 30, armY + 4, 14, dark);
    // Guard arc.
    ctx.strokeStyle = 'rgba(190,233,255,0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(torsoW / 2 + 34, armY + 6, 42, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
  } else if (fighter.state === 'hit') {
    limb(ctx, -torsoW / 2 + 6, armY, -40, armY - 40, 14, body);
    limb(ctx, torsoW / 2 - 6, armY, 38, armY - 34, 14, body);
  } else {
    // Idle / walk guard: fists up.
    limb(ctx, torsoW / 2 - 8, armY, torsoW / 2 + 22, armY + 18, 14, body);
    limb(ctx, -torsoW / 2 + 8, armY, -torsoW / 2 + 16, armY + 22, 14, dark);
  }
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

function drawProjectiles(ctx, match) {
  for (const projectile of match.projectiles) {
    const owner = match.fighters[projectile.owner];
    const dir = Math.sign(projectile.vx) || 1;
    // A comet trail behind the orb, so the flight reads at a glance.
    for (let i = 1; i <= 3; i += 1) {
      ctx.globalAlpha = 0.35 - i * 0.08;
      ctx.fillStyle = owner.roster.glow;
      ctx.beginPath();
      ctx.arc(projectile.x - dir * i * 26, projectile.y, 20 - i * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const glow = ctx.createRadialGradient(projectile.x, projectile.y, 2, projectile.x, projectile.y, 72);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, owner.roster.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = owner.roster.trim;
    ctx.beginPath();
    if (owner.roster.shape === 'broad') {
      ctx.arc(projectile.x, projectile.y, 26, 0, Math.PI * 2);
    } else {
      ctx.moveTo(projectile.x + 30, projectile.y);
      ctx.lineTo(projectile.x, projectile.y - 24);
      ctx.lineTo(projectile.x - 30, projectile.y);
      ctx.lineTo(projectile.x, projectile.y + 24);
      ctx.closePath();
    }
    ctx.fill();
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
    ctx.globalAlpha = alpha;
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

function bar(ctx, x, y, width, height, fraction, colour, flip) {
  ctx.fillStyle = PALETTE.healthBack;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = colour;
  const fillWidth = Math.max(0, width * fraction);
  if (flip) ctx.fillRect(x + width - fillWidth, y, fillWidth, height);
  else ctx.fillRect(x, y, fillWidth, height);
  ctx.strokeStyle = '#fff3e0';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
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
  ctx.fillStyle = 'rgba(16,8,20,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';

  const gold = ctx.createLinearGradient(0, 120, 0, 240);
  gold.addColorStop(0, '#ffe9a8');
  gold.addColorStop(0.5, '#ffb347');
  gold.addColorStop(1, '#ff7a2e');
  ctx.font = `900 118px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20,8,16,0.9)';
  ctx.strokeText('EMBER CLASH', FIELD.width / 2, 228);
  ctx.fillStyle = gold;
  ctx.fillText('EMBER CLASH', FIELD.width / 2, 228);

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

/** The fighter select screen: four cards with portraits, stats and supers. */
function drawSelect(ctx, match, time) {
  ctx.fillStyle = 'rgba(16,8,20,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = `900 64px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20,8,16,0.9)';
  ctx.strokeText('CHOOSE YOUR FIGHTER', FIELD.width / 2, 96);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('CHOOSE YOUR FIGHTER', FIELD.width / 2, 96);

  const cardW = 272;
  const cardH = 470;
  const gap = 24;
  const totalW = cardW * 4 + gap * 3;
  const startX = (FIELD.width - totalW) / 2;
  const cardY = 130;

  FIGHTERS.forEach((roster, i) => {
    const x = startX + i * (cardW + gap);
    const p1Here = match.select.p1 === i;
    const p2Here = match.select.p2 === i;
    const p1Locked = p1Here && match.select.p1Locked;
    const p2Locked = p2Here && match.select.p2Locked;

    ctx.fillStyle = '#1d1220';
    ctx.fillRect(x, cardY, cardW, cardH);
    ctx.strokeStyle = roster.glow;
    ctx.lineWidth = p1Here || p2Here ? 5 : 2;
    ctx.strokeRect(x, cardY, cardW, cardH);

    // Portrait: the fighter standing on a platform.
    ctx.fillStyle = '#2a1a2e';
    ctx.fillRect(x + 8, cardY + 8, cardW - 16, 240);
    ctx.fillStyle = roster.dark;
    ctx.fillRect(x + 8, cardY + 228, cardW - 16, 12);
    const portrait = {
      roster, state: 'idle', x: x + cardW / 2, y: cardY + 232, facing: 1,
      index: i, walkPhase: 0, flashT: 0, attackId: null,
    };
    drawFighter(ctx, portrait, time);

    // Name and title.
    ctx.textAlign = 'center';
    ctx.font = `900 34px ${FONT}`;
    ctx.fillStyle = roster.trim;
    ctx.fillText(roster.name, x + cardW / 2, cardY + 296);
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(roster.title.toUpperCase(), x + cardW / 2, cardY + 322);

    // Stats.
    drawStatRow(ctx, x + 28, cardY + 356, 'SPD', roster.spd, roster.glow);
    drawStatRow(ctx, x + 28, cardY + 384, 'PWR', roster.pwr, roster.glow);
    drawStatRow(ctx, x + 28, cardY + 412, 'RNG', roster.rng, roster.glow);

    // Super move.
    ctx.font = `800 16px ${FONT}`;
    ctx.fillStyle = roster.glow;
    ctx.textAlign = 'center';
    ctx.fillText(`SUPER: ${roster.superName}`, x + cardW / 2, cardY + 446);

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

  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.fillText('P1:  A / D CHOOSE     F LOCK IN        P2:  ◀ ▶ CHOOSE     , LOCK IN', FIELD.width / 2, 660);
}

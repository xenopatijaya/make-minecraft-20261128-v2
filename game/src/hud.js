// Everything painted on top of the world: the shard counter, score, hearts and gravity pill, the
// five-slot hotbar with its counts, the toast line for what just happened, and the title, paused,
// won and lost screens.
import { BLOCKS, HOTBAR, LIVES, SHARDS, VIEW } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const CREAM = '#f7ecd8';
const GOLD = '#ffcf6d';
const INK = 'rgba(9,16,26,0.72)';

function roundRect(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

function panel(g, x, y, w, h, alpha = 0.72, radius = 12) {
  g.fillStyle = `rgba(9,16,26,${alpha})`;
  roundRect(g, x, y, w, h, radius);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.09)';
  g.lineWidth = 1.5;
  g.stroke();
}

function spaced(g, text, x, y, spacing) {
  const align = g.textAlign;
  g.textAlign = 'left';
  let cursor = x;
  for (const ch of text) {
    g.fillText(ch, cursor, y);
    cursor += g.measureText(ch).width + spacing;
  }
  g.textAlign = align;
  return cursor;
}

function spacedWidth(g, text, spacing) {
  let width = 0;
  for (const ch of text) width += g.measureText(ch).width + spacing;
  return width - spacing;
}

/** The sun-shard diamond icon, drawn at (x, y) with radius r. */
function shardIcon(g, x, y, r, filled = true) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x + r * 0.72, y);
  g.lineTo(x, y + r);
  g.lineTo(x - r * 0.72, y);
  g.closePath();
  g.fillStyle = filled ? '#fff0b8' : 'rgba(255,255,255,0.16)';
  g.fill();
  g.strokeStyle = filled ? '#e0a13c' : 'rgba(255,255,255,0.3)';
  g.lineWidth = 2;
  g.stroke();
  if (filled) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.moveTo(x, y - r * 0.72);
    g.lineTo(x + r * 0.18, y - r * 0.1);
    g.lineTo(x - r * 0.16, y - r * 0.1);
    g.closePath();
    g.fill();
  }
}

/** A chunky heart, filled or hollow. */
function heart(g, x, y, size, filled) {
  g.beginPath();
  g.moveTo(x, y + size * 0.34);
  g.bezierCurveTo(x - size * 0.62, y - size * 0.1, x - size * 0.3, y - size * 0.62, x, y - size * 0.3);
  g.bezierCurveTo(x + size * 0.3, y - size * 0.62, x + size * 0.62, y - size * 0.1, x, y + size * 0.34);
  g.closePath();
  if (filled) {
    g.fillStyle = '#f2604b';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = 1.5;
    g.stroke();
  } else {
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 2;
    g.stroke();
  }
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function formatScore(points) {
  return Math.floor(points).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** The five placeable blocks, their counts and the selected slot. */
function drawHotbar(g, game) {
  const { run } = game;
  const slot = 66;
  const width = HOTBAR.length * slot + 16;
  const x0 = VIEW.width / 2 - width / 2;
  const y0 = VIEW.height - 92;
  panel(g, x0, y0, width, 76, 0.6, 14);
  HOTBAR.forEach((id, i) => {
    const x = x0 + 8 + i * slot;
    const y = y0 + 8;
    const selected = i === run.slot;
    const def = BLOCKS[id];
    g.fillStyle = selected ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(g, x, y, slot - 8, slot - 8, 8);
    g.fill();
    if (selected) {
      g.strokeStyle = CREAM;
      g.lineWidth = 2.5;
      g.stroke();
    }
    // A little isometric-ish swatch of the block's colours.
    g.fillStyle = def.colors.base;
    roundRect(g, x + 10, y + 10, slot - 28, slot - 32, 6);
    g.fill();
    g.fillStyle = def.colors.light ?? def.colors.base;
    g.fillRect(x + 12, y + 12, slot - 32, 5);
    if (def.colors.glow) {
      g.fillStyle = def.colors.glow;
      g.fillRect(x + slot * 0.42, y + slot * 0.36, 8, 8);
    }
    g.font = `bold 15px ${FONT}`;
    g.textAlign = 'left';
    g.fillStyle = selected ? CREAM : 'rgba(247,236,216,0.75)';
    g.fillText(String(i + 1), x + 7, y + slot - 14);
    g.textAlign = 'right';
    g.fillStyle = (run.pack[id] ?? 0) > 0 ? CREAM : 'rgba(247,236,216,0.35)';
    g.fillText(String(run.pack[id] ?? 0), x + slot - 14, y + slot - 14);
  });
}

/** Score, shards, lives, gravity and pack: the always-on readouts of a run. */
function drawHud(g, game) {
  const { run } = game;
  g.textAlign = 'left';

  // Goal and score, top left.
  panel(g, 20, 18, 306, 92, 0.62, 14);
  shardIcon(g, 48, 56, 15);
  g.font = `bold 22px ${FONT}`;
  g.fillStyle = CREAM;
  g.fillText(`${run.shards}`, 70, 64);
  g.font = `bold 15px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.72)';
  g.fillText(`/ ${SHARDS} SUN SHARDS`, 84, 63);
  g.font = `bold 13px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.6)';
  g.fillText(`MINED ${run.mined}   PLACED ${run.placed}   TIME ${formatTime(run.time)}`, 22, 92);
  g.font = `bold 26px ${FONT}`;
  g.fillStyle = GOLD;
  g.fillText(formatScore(run.score), 20, 132);
  g.font = `bold 12px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.5)';
  g.fillText('SCORE', 20, 148);
  if (run.gainedTimer > 0) {
    g.globalAlpha = Math.min(1, run.gainedTimer * 2);
    g.font = `bold 18px ${FONT}`;
    g.fillStyle = GOLD;
    g.fillText(`+${run.gained}`, 140, 132);
    g.globalAlpha = 1;
  }

  // Lives and gravity, top right.
  panel(g, VIEW.width - 274, 18, 254, 92, 0.62, 14);
  g.font = `bold 12px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.55)';
  g.fillText('LIVES', VIEW.width - 254, 42);
  for (let i = 0; i < LIVES; i += 1) heart(g, VIEW.width - 138 + i * 34, 42, 22, i < run.lives);
  const up = run.gdir < 0;
  g.fillStyle = up ? 'rgba(120,226,255,0.2)' : 'rgba(255,180,108,0.18)';
  roundRect(g, VIEW.width - 254, 60, 214, 34, 9);
  g.fill();
  g.strokeStyle = up ? 'rgba(140,236,255,0.7)' : 'rgba(255,190,120,0.6)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = up ? '#a9efff' : '#ffc98c';
  g.beginPath();
  const ax = VIEW.width - 234;
  const ay = 77;
  const dir = up ? -1 : 1;
  g.moveTo(ax, ay + 8 * dir);
  g.lineTo(ax - 7, ay - 5 * dir);
  g.lineTo(ax + 7, ay - 5 * dir);
  g.closePath();
  g.fill();
  g.font = `bold 14px ${FONT}`;
  g.fillStyle = up ? '#a9efff' : '#ffc98c';
  g.fillText(up ? 'GRAVITY UP' : 'GRAVITY DOWN', VIEW.width - 218, 83);
  g.font = `bold 12px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.45)';
  const muted = typeof game.muted === 'function' ? game.muted() : false;
  g.fillText(`F FLIP  ·  R RESTART  ·  M ${muted ? 'UNMUTE' : 'MUTE'}`, VIEW.width - 254, 116);

  drawHotbar(g, game);

  // The toast for the last thing that happened.
  if (run.messageTimer > 0 && run.message) {
    const alpha = Math.min(1, run.messageTimer * 1.8);
    g.globalAlpha = alpha;
    g.font = `bold 17px ${FONT}`;
    const text = run.message.toUpperCase();
    const width = g.measureText(text).width + 40;
    const x = VIEW.width / 2 - width / 2;
    const accent = run.messageKind === 'danger' ? '#ff8b6b' : run.messageKind === 'shard' ? GOLD : '#a9efff';
    panel(g, x, 108, width, 40, 0.66, 10);
    g.fillStyle = accent;
    g.textAlign = 'center';
    g.fillText(text, VIEW.width / 2, 134);
    g.textAlign = 'left';
    g.globalAlpha = 1;
  }
}

/** Large type with a warm shadow, used for every screen's heading. */
function heading(g, text, y, size, spacing = 6, color = CREAM) {
  g.font = `bold ${size}px ${FONT}`;
  g.textAlign = 'center';
  const width = spacedWidth(g, text, spacing);
  const x = VIEW.width / 2 - width / 2;
  g.fillStyle = 'rgba(6,12,22,0.55)';
  spaced(g, text, x + 3, y + 4, spacing);
  g.fillStyle = color;
  spaced(g, text, x, y, spacing);
  return width;
}

/** The title screen: big logo, two lines of lore, the controls, and the way in. */
function drawTitle(g, game, best, options = {}) {
  const { overlay = true, pulse = 0 } = options;
  g.textAlign = 'center';
  if (overlay) {
    g.fillStyle = 'rgba(7,13,24,0.42)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  } else {
    // A soft scrim behind the wordmark, so it stays legible over the low sun.
    const scrim = g.createLinearGradient(0, 236, 0, 596);
    scrim.addColorStop(0, 'rgba(6,11,20,0)');
    scrim.addColorStop(0.34, 'rgba(6,11,20,0.5)');
    scrim.addColorStop(0.62, 'rgba(6,11,20,0.52)');
    scrim.addColorStop(1, 'rgba(6,11,20,0)');
    g.fillStyle = scrim;
    g.fillRect(0, 236, VIEW.width, 360);
  }
  const titleSize = overlay ? 112 : 92;
  const titleY = overlay ? 268 : 372;
  heading(g, 'FLIPSTEAD', titleY, titleSize, 10);
  g.font = `bold ${overlay ? 21 : 18}px ${FONT}`;
  g.fillStyle = 'rgba(255,214,150,0.9)';
  spaced(g, 'A TWO-SIDED VOXEL SANDBOX', VIEW.width / 2 - spacedWidth(g, 'A TWO-SIDED VOXEL SANDBOX', 5) / 2, titleY + 36, 5);

  if (!overlay) {
    g.font = `bold 20px ${FONT}`;
    const hint = 'MINE · BUILD · FLIP GRAVITY';
    g.fillStyle = 'rgba(247,236,216,0.85)';
    spaced(g, hint, VIEW.width / 2 - spacedWidth(g, hint, 6) / 2, titleY + 74, 6);
  } else {
    g.font = `20px ${FONT}`;
    g.fillStyle = 'rgba(247,236,216,0.86)';
    g.fillText('Two islands, one sky. Mine the ground, flip gravity and build', VIEW.width / 2, titleY + 76);
    g.fillText('across the void to bring back all six sun shards.', VIEW.width / 2, titleY + 104);
    panel(g, VIEW.width / 2 - 400, titleY + 132, 800, 124, 0.55, 14);
    g.font = `15px ${FONT}`;
    g.fillStyle = 'rgba(247,236,216,0.82)';
    g.fillText('A / D  or  ← →   walk          W / Space   jump          Left click   mine', VIEW.width / 2, titleY + 162);
    g.fillText('Right click   build from the hotbar (1–5)          F   flip gravity', VIEW.width / 2, titleY + 188);
    g.fillText('R   restart          P   pause          M   mute', VIEW.width / 2, titleY + 214);
  }
  const prompt = overlay ? 'PRESS SPACE OR CLICK TO DIVE IN' : 'PRESS SPACE OR CLICK TO START';
  g.globalAlpha = 0.65 + Math.sin(pulse * 3) * 0.3;
  g.font = `bold ${overlay ? 22 : 20}px ${FONT}`;
  g.fillStyle = GOLD;
  spaced(g, prompt, VIEW.width / 2 - spacedWidth(g, prompt, 5) / 2, titleY + (overlay ? 300 : 118), 5);
  g.globalAlpha = 1;
  if (best > 0) {
    g.font = `bold 14px ${FONT}`;
    g.fillStyle = 'rgba(247,236,216,0.6)';
    spaced(g, `BEST SCORE ${formatScore(best)}`, VIEW.width / 2 - spacedWidth(g, `BEST SCORE ${formatScore(best)}`, 4) / 2, titleY + (overlay ? 334 : 148), 4);
  }
}

/** Paused: dim the world and say how to carry on. */
function drawPaused(g) {
  g.fillStyle = 'rgba(7,13,24,0.6)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  heading(g, 'PAUSED', 340, 64, 10);
  g.font = `19px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(247,236,216,0.85)';
  g.fillText('P or Space to carry on   ·   R to start over', VIEW.width / 2, 388);
}

/** The win screen: six shards, the score, and the way back in. */
function drawWin(g, game) {
  const { run } = game;
  g.fillStyle = 'rgba(7,13,24,0.36)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const warmth = g.createRadialGradient(VIEW.width / 2, 300, 40, VIEW.width / 2, 300, 620);
  warmth.addColorStop(0, 'rgba(255,196,104,0.16)');
  warmth.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = warmth;
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.restore();
  heading(g, 'SIX SUN SHARDS', 250, 68, 8, '#ffe9ab');
  g.font = `bold 17px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(169,239,255,0.9)';
  spaced(g, 'THE SKY IS WHOLE AGAIN', VIEW.width / 2 - spacedWidth(g, 'THE SKY IS WHOLE AGAIN', 5) / 2, 288, 5);

  panel(g, VIEW.width / 2 - 380, 320, 760, 198, 0.68, 16);
  g.textAlign = 'center';
  g.font = `bold 46px ${FONT}`;
  g.fillStyle = GOLD;
  g.fillText(formatScore(run.score), VIEW.width / 2, 384);
  g.font = `bold 12px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.55)';
  spaced(g, 'FINAL SCORE', VIEW.width / 2 - spacedWidth(g, 'FINAL SCORE', 4) / 2, 406, 4);
  g.font = `16px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.85)';
  g.fillText(`${run.mined} blocks mined  ·  ${run.placed} placed  ·  ${formatTime(run.time)} on the clock`, VIEW.width / 2, 448);
  g.fillText(`Lives kept ${run.lives} of 3  (+${run.lives * 250} bonus)`, VIEW.width / 2, 474);
  g.fillText('Every shard from both sides of the sky.', VIEW.width / 2, 500);
  g.font = `bold 20px ${FONT}`;
  g.fillStyle = CREAM;
  spaced(g, 'PRESS R OR SPACE TO RUN AGAIN', VIEW.width / 2 - spacedWidth(g, 'PRESS R OR SPACE TO RUN AGAIN', 4) / 2, 566, 4);
}

/** The lost screen: why the run ended, what it earned, and the way back in. */
function drawLost(g, game) {
  const { run } = game;
  g.fillStyle = 'rgba(20,7,10,0.55)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  heading(g, 'THE VOID WINS', 280, 72, 8, '#ffb59c');
  g.font = `17px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,214,196,0.85)';
  g.fillText(run.cause || 'The last life slipped away.', VIEW.width / 2, 320);
  g.font = `bold 40px ${FONT}`;
  g.fillStyle = GOLD;
  g.fillText(formatScore(run.score), VIEW.width / 2, 392);
  g.font = `bold 12px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.55)';
  spaced(g, 'SCORE', VIEW.width / 2 - spacedWidth(g, 'SCORE', 4) / 2, 412, 4);
  g.font = `17px ${FONT}`;
  g.fillStyle = 'rgba(247,236,216,0.85)';
  g.fillText(`${run.shards} of 6 sun shards   ·   ${run.mined} blocks mined   ·   ${run.placed} placed`, VIEW.width / 2, 452);
  g.font = `bold 20px ${FONT}`;
  g.fillStyle = CREAM;
  spaced(g, 'PRESS R OR SPACE TO TRY AGAIN', VIEW.width / 2 - spacedWidth(g, 'PRESS R OR SPACE TO TRY AGAIN', 4) / 2, 512, 4);
}

/** The whole overlay for the current mode, after the world has been drawn. */
function drawScreen(g, game, best, pulse = 0, titleOptions = null) {
  const { run } = game;
  if (run.mode === MODE_PLAY) {
    drawHud(g, game);
  } else if (run.mode === MODE_TITLE) {
    drawTitle(g, game, best, { overlay: titleOptions?.overlay ?? true, pulse });
  } else if (run.mode === MODE_PAUSED) {
    drawHud(g, game);
    drawPaused(g);
  } else if (run.mode === MODE_WON) {
    drawWin(g, game);
  } else if (run.mode === MODE_LOST) {
    drawLost(g, game);
  }
  g.textAlign = 'left';
}

export { drawHud, drawTitle, drawScreen, formatScore, formatTime, heart, shardIcon, panel };

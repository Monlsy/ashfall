// Full-screen moments: the title, the win and the fall. All three are drawn on
// the same canvas as the world, so the ash keeps falling behind the words.

import { COLOR } from './constants.js';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const SERIF = 'Georgia, "Times New Roman", serif';
const INK = 'rgba(10, 9, 14, 0.72)';

function dim(ctx, w, h, strength = 0.62) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `rgba(8, 7, 12, ${strength})`);
  grad.addColorStop(0.55, `rgba(12, 10, 16, ${strength * 0.82})`);
  grad.addColorStop(1, `rgba(6, 5, 9, ${strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function spacedText(ctx, text, x, y, spacing) {
  let cursor = x;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
  return cursor - x;
}

function spacedWidth(ctx, text, spacing) {
  let total = 0;
  for (const ch of text) total += ctx.measureText(ch).width + spacing;
  return total - spacing;
}

function wrapCjk(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawTitle(ctx, w, h, time) {
  dim(ctx, w, h, 0.58);
  const pulse = 0.72 + 0.28 * Math.sin(time * 2.4);
  const big = Math.min(w * 0.155, h * 0.21, 168);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(239, 227, 205, 0.55)';
  ctx.font = `${Math.round(big * 0.105)}px ${MONO}`;
  spacedText(ctx, 'A 2D VOXEL SANDBOX ABOUT TIME', w / 2 - spacedWidth(ctx, 'A 2D VOXEL SANDBOX ABOUT TIME', big * 0.05) / 2, h * 0.22, big * 0.05);

  ctx.font = `700 ${Math.round(big)}px ${SERIF}`;
  const width = ctx.measureText('ASHFALL').width;
  const glow = ctx.createLinearGradient(0, h * 0.32, 0, h * 0.32 + big);
  glow.addColorStop(0, '#fff3cd');
  glow.addColorStop(0.45, COLOR.gold);
  glow.addColorStop(1, '#b8742e');
  ctx.fillStyle = glow;
  ctx.shadowColor = 'rgba(255, 196, 92, 0.45)';
  ctx.shadowBlur = 34;
  spacedText(ctx, 'ASHFALL', w / 2 - spacedWidth(ctx, 'ASHFALL', big * 0.05) / 2, h * 0.36, big * 0.05);
  ctx.shadowBlur = 0;
  const ruleY = h * 0.36 + big * 0.62;
  ctx.strokeStyle = 'rgba(255, 210, 94, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2 - width * 0.6, ruleY);
  ctx.lineTo(w / 2 + width * 0.6, ruleY);
  ctx.stroke();

  ctx.fillStyle = 'rgba(239, 227, 205, 0.92)';
  ctx.font = `${Math.round(Math.min(21, w * 0.017))}px ${SERIF}`;
  const cjk = '世界在你手中风化。所有方块都会老去、崩塌、化为灰烬——只有星金封印的建筑才能永存。';
  const lines = wrapCjk(ctx, cjk, Math.min(900, w * 0.78));
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.58 + i * 32));

  ctx.fillStyle = 'rgba(239, 227, 205, 0.6)';
  ctx.font = `${Math.round(Math.min(12, w * 0.0095))}px ${MONO}`;
  ctx.fillText('THE WORLD WEATHERS IN YOUR HANDS. EVERY BLOCK AGES, CRUMBLES, TURNS TO ASH —', w / 2, h * 0.66);
  ctx.fillText('ONLY WHAT STAR-GOLD SEALS WILL LAST.', w / 2, h * 0.66 + 18);

  // Three beats of the loop.
  const cols = [
    ['01 · DIG', 'Six star-gold stones sleep\nsixty metres down.'],
    ['02 · SEAL', 'Plant star-gold to hold a\nfield of blocks still.'],
    ['03 · LIGHT', 'Carry the six back to the\nEternal Beacon.'],
  ];
  const colW = Math.min(230, w * 0.2);
  const total = cols.length * colW + 40;
  cols.forEach(([title, body], i) => {
    const x = w / 2 - total / 2 + i * (colW + 20);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOR.gold;
    ctx.font = `700 ${Math.round(Math.min(13, w * 0.011))}px ${MONO}`;
    ctx.fillText(title, x, h * 0.77);
    ctx.fillStyle = 'rgba(239, 227, 205, 0.62)';
    ctx.font = `${Math.round(Math.min(12, w * 0.0095))}px ${MONO}`;
    body.split('\n').forEach((line, li) => ctx.fillText(line, x, h * 0.77 + 22 + li * 17));
  });

  ctx.textAlign = 'center';
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff1c8';
  ctx.font = `700 ${Math.round(Math.min(18, w * 0.015))}px ${MONO}`;
  spacedText(ctx, 'PRESS ENTER OR CLICK TO BEGIN', w / 2 - spacedWidth(ctx, 'PRESS ENTER OR CLICK TO BEGIN', 2) / 2, h * 0.9, 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(239, 227, 205, 0.4)';
  ctx.font = `${Math.round(Math.min(11, w * 0.0085))}px ${MONO}`;
  ctx.fillText('WASD MOVE   ·   SPACE JUMP   ·   LMB MINE   ·   RMB PLACE   ·   E LIGHT THE BEACON   ·   R RESTART', w / 2, h * 0.95);
}

export function drawWin(ctx, w, h, time, stats) {
  dim(ctx, w, h, 0.7);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glow = ctx.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h * 0.4, h * 0.6);
  glow.addColorStop(0, 'rgba(255, 208, 110, 0.22)');
  glow.addColorStop(1, 'rgba(255, 208, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(239, 227, 205, 0.55)';
  ctx.font = `12px ${MONO}`;
  spacedText(ctx, 'THE SIX STONES TAKE LIGHT', w / 2 - spacedWidth(ctx, 'THE SIX STONES TAKE LIGHT', 3) / 2, h * 0.26, 3);

  ctx.font = `700 ${Math.round(Math.min(74, w * 0.075))}px ${SERIF}`;
  const title = 'THE BEACON BURNS';
  const width = spacedWidth(ctx, title, 2);
  ctx.shadowColor = 'rgba(255, 200, 90, 0.55)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffe9ae';
  spacedText(ctx, title, w / 2 - width / 2, h * 0.37, 2);
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(239, 227, 205, 0.8)';
  ctx.font = `${Math.round(Math.min(18, w * 0.015))}px ${SERIF}`;
  ctx.fillText('The ash keeps falling. Around the beacon, it cannot land.', w / 2, h * 0.47);

  const statsY = h * 0.58;
  const items = [
    ['TIME', stats.time],
    ['STAR-GOLD', `${stats.gold} / 6`],
    ['DEEPEST', `${stats.depth} m`],
    ['BLOCKS SAVED', String(stats.sealed)],
  ];
  const gap = Math.min(170, w * 0.16);
  items.forEach(([label, value], i) => {
    const x = w / 2 + (i - (items.length - 1) / 2) * gap;
    ctx.fillStyle = 'rgba(239, 227, 205, 0.45)';
    ctx.font = `${Math.round(Math.min(10, w * 0.0085))}px ${MONO}`;
    ctx.fillText(label, x, statsY);
    ctx.fillStyle = COLOR.gold;
    ctx.font = `700 ${Math.round(Math.min(24, w * 0.02))}px ${MONO}`;
    ctx.fillText(value, x, statsY + 28);
  });

  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 3);
  ctx.fillStyle = COLOR.paper;
  ctx.font = `700 ${Math.round(Math.min(15, w * 0.0125))}px ${MONO}`;
  spacedText(ctx, 'PRESS R TO WALK INTO THE ASH AGAIN', w / 2 - spacedWidth(ctx, 'PRESS R TO WALK INTO THE ASH AGAIN', 2) / 2, h * 0.78, 2);
  ctx.globalAlpha = 1;
}

export function drawLose(ctx, w, h, time, stats) {
  dim(ctx, w, h, 0.74);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const wake = ctx.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, h * 0.8);
  wake.addColorStop(0, 'rgba(0,0,0,0)');
  wake.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = wake;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255, 138, 92, 0.75)';
  ctx.font = `12px ${MONO}`;
  spacedText(ctx, 'THE GROUND WAS NEVER YOURS', w / 2 - spacedWidth(ctx, 'THE GROUND WAS NEVER YOURS', 3) / 2, h * 0.3, 3);

  ctx.font = `700 ${Math.round(Math.min(64, w * 0.062))}px ${SERIF}`;
  const title = 'THE VOID CLAIMED YOU';
  ctx.fillStyle = '#e8d8c4';
  const width = spacedWidth(ctx, title, 1);
  spacedText(ctx, title, w / 2 - width / 2, h * 0.41, 1);

  ctx.fillStyle = 'rgba(239, 227, 205, 0.6)';
  ctx.font = `${Math.round(Math.min(17, w * 0.014))}px ${SERIF}`;
  ctx.fillText('You fell through a floor that had finished weathering.', w / 2, h * 0.51);

  const items = [
    ['SURVIVED', stats.time],
    ['STAR-GOLD', `${stats.gold} / 6`],
    ['DEEPEST', `${stats.depth} m`],
    ['WORLD LEFT', `${stats.intact}%`],
  ];
  const gap = Math.min(170, w * 0.16);
  items.forEach(([label, value], i) => {
    const x = w / 2 + (i - (items.length - 1) / 2) * gap;
    ctx.fillStyle = 'rgba(239, 227, 205, 0.42)';
    ctx.font = `${Math.round(Math.min(10, w * 0.0085))}px ${MONO}`;
    ctx.fillText(label, x, h * 0.62);
    ctx.fillStyle = 'rgba(239, 227, 205, 0.9)';
    ctx.font = `700 ${Math.round(Math.min(24, w * 0.02))}px ${MONO}`;
    ctx.fillText(value, x, h * 0.62 + 28);
  });

  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 3);
  ctx.fillStyle = COLOR.paper;
  ctx.font = `700 ${Math.round(Math.min(15, w * 0.0125))}px ${MONO}`;
  spacedText(ctx, 'PRESS R TO TRY AGAIN', w / 2 - spacedWidth(ctx, 'PRESS R TO TRY AGAIN', 2) / 2, h * 0.79, 2);
  ctx.globalAlpha = 1;
}

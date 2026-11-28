// The HUD: a thin brass instrument panel over the world. Star-gold pips are the
// goal, the beacon's six sockets the score, the depth and the run clock the
// pressure, and the weather line the warning that the ground beneath you is
// deciding to stop being ground.

import { BLOCKS, COLOR, HOTBAR, STAR_GOLD, WIN_STAR_GOLD } from './constants.js';

const GOLD = COLOR.gold;
const INK = 'rgba(13,12,18,0.72)';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const DISPLAY = 'Georgia, "Times New Roman", serif';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function panel(ctx, x, y, w, h, accent = 'rgba(255,210,94,0.28)') {
  ctx.fillStyle = INK;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = GOLD;
  ctx.fillRect(x, y, 3, h);
}

function diamond(ctx, x, y, r, filled) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = GOLD;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,210,94,0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export class Hud {
  constructor() {
    this.pulse = 0;
  }

  draw(ctx, width, height, state) {
    const { world, player, elapsed, warning, victory, nearBeacon } = state;
    this.pulse += state.dt;
    const scale = clamp(Math.min(width / 1280, height / 760), 0.72, 1.35);
    const m = Math.round(18 * scale);
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // — Top-left: name and the run clock ————————————————————
    const leftW = Math.round(292 * scale);
    const topH = Math.round(92 * scale);
    panel(ctx, m, m, leftW, topH);
    ctx.fillStyle = COLOR.paper;
    ctx.font = `700 ${Math.round(28 * scale)}px ${DISPLAY}`;
    ctx.fillText('ASHFALL', m + 16 * scale, m + 28 * scale);
    ctx.fillStyle = 'rgba(239,227,205,0.5)';
    ctx.font = `${Math.round(10 * scale)}px ${MONO}`;
    ctx.fillText('E N T R O P Y   S A N D B O X', m + 17 * scale, m + 48 * scale);
    ctx.fillStyle = GOLD;
    ctx.font = `700 ${Math.round(16 * scale)}px ${MONO}`;
    ctx.fillText(`T+ ${clock(elapsed)}`, m + 17 * scale, m + 72 * scale);
    ctx.fillStyle = 'rgba(239,227,205,0.55)';
    ctx.font = `${Math.round(11 * scale)}px ${MONO}`;
    const entropy = Math.round(world.entropy() * 100);
    ctx.fillStyle = entropy > 55 ? 'rgba(255,138,92,0.9)' : 'rgba(239,227,205,0.55)';
    ctx.fillText(`ENTROPY ${entropy}%`, m + 150 * scale, m + 72 * scale);

    // — Top-centre: the beacon and its six sockets —————————————
    const cw = Math.round(360 * scale);
    const cx = width / 2 - cw / 2;
    const ch = Math.round(92 * scale);
    panel(ctx, cx, m, cw, ch, victory ? 'rgba(255,226,140,0.8)' : 'rgba(255,210,94,0.28)');
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(239,227,205,0.65)';
    ctx.font = `${Math.round(10 * scale)}px ${MONO}`;
    ctx.fillText('E T E R N A L   B E A C O N', width / 2, m + 18 * scale);
    const carried = Math.min(WIN_STAR_GOLD, player.count(STAR_GOLD));
    const pips = WIN_STAR_GOLD;
    const gap = Math.round(22 * scale);
    for (let i = 0; i < pips; i += 1) {
      diamond(ctx, width / 2 + (i - (pips - 1) / 2) * gap, m + 42 * scale, Math.round(6 * scale), i < carried);
    }
    let status = `${carried} / ${WIN_STAR_GOLD}  STAR-GOLD`;
    let statusColor = 'rgba(239,227,205,0.8)';
    if (world.beacon.lit) {
      status = 'BEACON LIT — THE WORLD HOLDS';
      statusColor = GOLD;
    } else if (carried >= WIN_STAR_GOLD) {
      status = nearBeacon ? 'PRESS E — LIGHT THE BEACON' : 'RETURN TO THE BEACON';
      statusColor = GOLD;
    }
    ctx.fillStyle = statusColor;
    ctx.font = `700 ${Math.round(12 * scale)}px ${MONO}`;
    ctx.fillText(status, width / 2, m + 70 * scale);

    // — Top-right: depth and the weather ————————————————————
    const rw = Math.round(206 * scale);
    const rx = width - m - rw;
    panel(ctx, rx, m, rw, topH, warning.count > 6 ? 'rgba(255,120,80,0.6)' : 'rgba(255,210,94,0.28)');
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(239,227,205,0.55)';
    ctx.font = `${Math.round(10 * scale)}px ${MONO}`;
    ctx.fillText('D E P T H', rx + 14 * scale, m + 18 * scale);
    ctx.fillStyle = COLOR.paper;
    ctx.font = `700 ${Math.round(24 * scale)}px ${MONO}`;
    ctx.fillText(`${String(player.depth).padStart(2, ' ')} m`, rx + 14 * scale, m + 42 * scale);
    const risky = warning.count > 4 || warning.nearest < 8;
    const blink = 0.62 + 0.38 * Math.sin(this.pulse * 7);
    ctx.globalAlpha = risky ? blink : 0.75;
    ctx.fillStyle = risky ? COLOR.warn : 'rgba(239,227,205,0.6)';
    ctx.font = `700 ${Math.round(10 * scale)}px ${MONO}`;
    ctx.fillText(risky ? '◈ WEATHERING NEARBY' : '◇ AIR IS STILL', rx + 14 * scale, m + 68 * scale);
    ctx.globalAlpha = 1;
    if (player.depth > 62) {
      ctx.fillStyle = 'rgba(255,138,92,0.7)';
      ctx.font = `${Math.round(9 * scale)}px ${MONO}`;
      ctx.fillText('THE VOID LIES BENEATH THE SHALE.', rx + 14 * scale, m + 84 * scale);
    } else if (player.depth > 36) {
      ctx.fillStyle = 'rgba(255,210,94,0.55)';
      ctx.font = `${Math.round(9 * scale)}px ${MONO}`;
      ctx.fillText('THE DEEP IS SLOW. STILL NOT SAFE.', rx + 14 * scale, m + 84 * scale);
    }

    // — Resonance: which way the nearest seam (or the beacon) lies ————
    if (state.hint && !world.beacon.lit) {
      const hy2 = m + topH + 8 * scale;
      panel(ctx, rx, hy2, rw, 30 * scale, 'rgba(255,210,94,0.2)');
      const hint = state.hint;
      const adx = Math.abs(hint.dx);
      const ady = Math.abs(hint.dy);
      const arrow = adx > ady ? (hint.dx > 0 ? '→' : '←') : (hint.dy > 0 ? '↓' : '↑');
      ctx.textAlign = 'left';
      ctx.fillStyle = hint.kind === 'beacon' ? GOLD : 'rgba(255,224,150,0.9)';
      ctx.font = `700 ${Math.round(10 * scale)}px ${MONO}`;
      ctx.fillText(hint.kind === 'beacon' ? '◈ BEACON' : '✦ RESONANCE', rx + 14 * scale, hy2 + 15 * scale);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(239,227,205,0.8)';
      ctx.fillText(`${Math.round(hint.dist)} m  ${arrow}`, rx + rw - 12 * scale, hy2 + 15 * scale);
      ctx.textAlign = 'left';
    }

    // — Bottom-left: hotbar ————————————————————————————————
    const slot = Math.round(52 * scale);
    const hotW = HOTBAR.length * (slot + 6 * scale) + 10 * scale;
    const hy = height - m - slot - 10 * scale;
    panel(ctx, m, hy, hotW, slot + 10 * scale);
    for (let i = 0; i < HOTBAR.length; i += 1) {
      const id = HOTBAR[i];
      const sx = m + 6 * scale + i * (slot + 6 * scale);
      const sy = hy + 5 * scale;
      const active = i === player.selected;
      ctx.fillStyle = active ? 'rgba(255,210,94,0.18)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(sx, sy, slot, slot);
      ctx.strokeStyle = active ? GOLD : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = active ? 2 : 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, slot - 1, slot - 1);
      const def = BLOCKS[id];
      ctx.fillStyle = def.colors.base;
      ctx.fillRect(sx + 8 * scale, sy + 8 * scale, slot - 16 * scale, slot - 22 * scale);
      ctx.fillStyle = def.colors.top;
      ctx.fillRect(sx + 8 * scale, sy + 8 * scale, slot - 16 * scale, 4 * scale);
      if (id === STAR_GOLD) {
        ctx.fillStyle = '#fff3bd';
        ctx.fillRect(sx + slot * 0.42, sy + slot * 0.38, 4 * scale, 4 * scale);
      }
      const count = player.count(id);
      ctx.textAlign = 'right';
      ctx.font = `700 ${Math.round(11 * scale)}px ${MONO}`;
      ctx.fillStyle = count > 0 ? COLOR.paper : 'rgba(239,227,205,0.3)';
      ctx.fillText(String(count), sx + slot - 4 * scale, sy + slot - 8 * scale);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(239,227,205,0.4)';
      ctx.font = `${Math.round(8 * scale)}px ${MONO}`;
      ctx.fillText(String(i + 1), sx + 4 * scale, sy + 9 * scale);
    }

    // — Bottom-right: controls —————————————————————————————
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(239,227,205,0.42)';
    ctx.font = `${Math.round(10 * scale)}px ${MONO}`;
    ctx.fillText('WASD / ARROWS  MOVE', width - m, height - m - Math.round(48 * scale));
    ctx.fillText('LMB MINE · RMB PLACE · 1-6 / WHEEL', width - m, height - m - Math.round(32 * scale));
    ctx.fillText('E LIGHT BEACON · R RESTART · M MUTE', width - m, height - m - Math.round(16 * scale));

    // — Context prompt ————————————————————————————————————
    if (nearBeacon && !victory && !world.beacon.lit) {
      const ready = player.count(STAR_GOLD) >= WIN_STAR_GOLD;
      const w = Math.round(360 * scale);
      const y = height - m - slot - 86 * scale;
      ctx.fillStyle = INK;
      ctx.fillRect(width / 2 - w / 2, y, w, 40 * scale);
      ctx.strokeStyle = ready ? GOLD : 'rgba(239,227,205,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(width / 2 - w / 2 + 0.5, y + 0.5, w - 1, 40 * scale - 1);
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(13 * scale)}px ${MONO}`;
      ctx.fillStyle = ready ? GOLD : 'rgba(239,227,205,0.6)';
      ctx.fillText(
        ready ? 'E — SET THE SIX STONES ALIGHT' : `THE BEACON NEEDS ${WIN_STAR_GOLD - player.count(STAR_GOLD)} MORE STAR-GOLD`,
        width / 2, y + 20 * scale,
      );
    }

    // — Weather banner ————————————————————————————————————
    if (warning.count > 22) {
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(this.pulse * 5);
      ctx.fillStyle = COLOR.warn;
      ctx.font = `700 ${Math.round(11 * scale)}px ${MONO}`;
      ctx.fillText('THE ASH IS WAKING — KEEP MOVING', width / 2, height - m - slot - 108 * scale);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

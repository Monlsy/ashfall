// Rendering: a dusk sky over grey ridges, chunky flat-colour tiles with their
// own speckle patterns, visible weathering cracks, gold seams on sealed blocks,
// a lantern that carves light out of the deep, and ash always drifting down.

import {
  AIR, ASH, BEACON, BLOCKS, COLOR, GLOWCAP, ORE, STAR_GOLD, TILE,
} from './constants.js';
import { hash2, makeNoise1, octave1 } from './rng.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function shadeCache() {
  const cache = new Map();
  return (hex, amount) => {
    const key = `${hex}|${amount.toFixed(2)}`;
    if (cache.has(key)) return cache.get(key);
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * amount);
    const g = Math.round(((n >> 8) & 255) * amount);
    const b = Math.round((n & 255) * amount);
    const out = `rgb(${r},${g},${b})`;
    cache.set(key, out);
    return out;
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = 0;
    this.height = 0;
    this.shade = shadeCache();
    this.ash = [];
    this.time = 0;
    this.ridge = [makeNoise1(913), makeNoise1(417), makeNoise1(661)];
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.spawnAsh();
  }

  spawnAsh() {
    const count = Math.round((this.width * this.height) / 9000);
    this.ash = [];
    for (let i = 0; i < count; i += 1) {
      this.ash.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: 1 + Math.random() * 1.8,
        speed: 6 + Math.random() * 18,
        drift: -8 + Math.random() * 16,
        alpha: 0.15 + Math.random() * 0.45,
        layer: 0.4 + Math.random() * 0.8,
      });
    }
  }

  screenToWorld(sx, sy, cam) {
    return { x: cam.x + (sx - this.width / 2) / TILE, y: cam.y + (sy - this.height / 2) / TILE };
  }

  render(state) {
    const { world, player, cam, particles, dt } = state;
    this.time += dt;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.width, this.height);

    const localSurface = world.surfaceAt(cam.x);
    const horizon = this.height / 2 + (localSurface - cam.y) * TILE;

    this.drawSky(horizon, cam, world);
    this.drawRidges(horizon, cam, world);

    ctx.save();
    ctx.translate(Math.round(this.width / 2 - cam.x * TILE), Math.round(this.height / 2 - cam.y * TILE));

    const viewLeft = Math.floor(cam.x - this.width / TILE / 2) - 2;
    const viewRight = Math.ceil(cam.x + this.width / TILE / 2) + 2;
    const viewTop = Math.floor(cam.y - this.height / TILE / 2) - 2;
    const viewBottom = Math.ceil(cam.y + this.height / TILE / 2) + 2;

    this.drawTerrain(world, player, viewLeft, viewRight, viewTop, viewBottom);
    if (world.beacon.lit) this.drawBeam(world, player);
    this.drawPlayer(player, world);
    this.drawParticles(particles);
    this.drawCursor(world, player, state);
    ctx.restore();

    this.drawAsh(dt, horizon);
    this.drawVignette(world, player, cam);
  }

  drawSky(horizon, cam, world) {
    const ctx = this.ctx;
    const top = Math.min(horizon, this.height);
    if (top <= 0) {
      ctx.fillStyle = '#111019';
      ctx.fillRect(0, 0, this.width, this.height);
      return;
    }
    const grad = ctx.createLinearGradient(0, horizon - this.height * 0.95, 0, horizon);
    grad.addColorStop(0, COLOR.skyTop);
    grad.addColorStop(0.48, COLOR.skyMid);
    grad.addColorStop(0.82, COLOR.skyLow);
    grad.addColorStop(1, '#d99a63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, Math.max(0, top));

    // A dead ember sun hanging over the ash flats.
    const sunX = this.width * 0.72 - cam.x * 1.2;
    const sunY = horizon - this.height * 0.36;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, this.height * 0.34);
    halo.addColorStop(0, 'rgba(255, 214, 150, 0.55)');
    halo.addColorStop(0.4, 'rgba(226, 138, 92, 0.16)');
    halo.addColorStop(1, 'rgba(226, 138, 92, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, this.width, Math.max(0, top));
    ctx.fillStyle = 'rgba(255, 228, 176, 0.85)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 238, 205, 0.25)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();

    const underTop = Math.max(0, top);
    if (underTop < this.height) {
      const below = ctx.createLinearGradient(0, underTop, 0, this.height);
      below.addColorStop(0, '#3b2a2c');
      below.addColorStop(0.4, '#1c1820');
      below.addColorStop(1, COLOR.void);
      ctx.fillStyle = below;
      ctx.fillRect(0, underTop, this.width, this.height - underTop);
    }
  }

  drawRidges(horizon, cam, world) {
    const ctx = this.ctx;
    const layers = [
      { scale: 0.006, amp: 110, off: 0.1, color: '#4b3238', parallax: 0.25 },
      { scale: 0.012, amp: 74, off: 0.45, color: '#37262e', parallax: 0.45 },
      { scale: 0.024, amp: 46, off: 1.2, color: '#251a23', parallax: 0.7 },
    ];
    for (let l = 0; l < layers.length; l += 1) {
      const layer = layers[l];
      const shift = -cam.x * layer.parallax * TILE * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, horizon + 40);
      for (let sx = -20; sx <= this.width + 20; sx += 14) {
        const n = octave1(this.ridge[l], (sx - shift) * layer.scale + layer.off, 3);
        const y = horizon - 8 - n * layer.amp;
        ctx.lineTo(sx, y);
      }
      ctx.lineTo(this.width, horizon + 40);
      ctx.closePath();
      ctx.fillStyle = layer.color;
      ctx.fill();
    }
  }

  drawTerrain(world, player, x0, x1, y0, y1) {
    const ctx = this.ctx;
    const px = player.x;
    const py = player.y;
    const left = clamp(x0, 0, world.w - 1);
    const right = clamp(x1, 0, world.w - 1);
    const top = clamp(y0, 0, world.h - 1);
    const bottom = clamp(y1, 0, world.h - 1);

    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const id = world.get(x, y);
        const sx = x * TILE;
        const sy = y * TILE;
        if (id === AIR) {
          if (y > world.surfaceAt(x) && x > 0 && x < world.w - 1) {
            // A textured back wall so a collapsing shaft reads as a hole with
            // depth, not as a hole punched through the screen. The lantern
            // reaches it, which is what makes a cave navigable.
            ctx.fillStyle = '#262130';
            ctx.fillRect(sx, sy, TILE, TILE);
            const h1 = hash2(x, y, 97);
            if (h1 > 0.55) {
              ctx.fillStyle = 'rgba(80,68,88,0.55)';
              ctx.fillRect(sx + 3 + hash2(x, y, 101) * 14, sy + 4 + hash2(x, y, 103) * 12, 5, 3);
            }
            if (h1 < 0.14) {
              ctx.fillStyle = 'rgba(10,8,14,0.75)';
              ctx.fillRect(sx, sy + 10 + hash2(x, y, 107) * 10, TILE, 2);
            }
            if (Math.abs(h1 - 0.38) < 0.03) {
              ctx.fillStyle = 'rgba(96,80,72,0.35)';
              ctx.fillRect(sx + 6, sy + 3, 2, TILE - 6);
            }
            const airLight = this.lightAt(world, x, y, px, py);
            if (airLight < 0.98) {
              ctx.fillStyle = `rgba(7,6,13,${(1 - airLight) * 0.72})`;
              ctx.fillRect(sx, sy, TILE, TILE);
            }
          }
          continue;
        }
        if (id === BEACON) continue;
        const def = BLOCKS[id];
        const wear = world.sealed[y * world.w + x] ? 0 : world.wear[y * world.w + x];
        this.drawBlock(ctx, id, def, x, y, sx, sy, wear, world);
        if (world.sealed[y * world.w + x]) this.drawSeal(ctx, x, y, sx, sy);

        // Light: deeper is darker, unless a lamp or a glowing thing reaches.
        if (y > world.surfaceAt(x) + 1) {
          const light = this.lightAt(world, x, y, px, py);
          if (light < 0.98) {
            ctx.fillStyle = `rgba(7,6,13,${(1 - light) * 0.76})`;
            ctx.fillRect(sx, sy, TILE, TILE);
          }
        }
      }
    }

    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        if (world.get(x, y) === BEACON) this.drawBeacon(world, x, y, player);
      }
    }
  }

  lightAt(world, x, y, px, py) {
    const cx = x + 0.5;
    const cy = y + 0.5;
    const lantern = clamp(1 - Math.hypot(cx - px, cy - (py - 0.9)) / 18, 0, 1);
    let light = 0.05 + Math.pow(lantern, 1.4) * 1.35;
    const id = world.get(x, y);
    if (id === GLOWCAP || id === ORE || id === STAR_GOLD) light = Math.max(light, 0.82);
    // Ore and glowcaps are lamps of their own, so a vein lights its seam.
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const near = world.get(x + dx, y + dy);
        if (near === ORE || near === STAR_GOLD || near === GLOWCAP) {
          const dist = Math.hypot(dx, dy);
          light = Math.max(light, clamp(1 - dist / 4.2, 0, 1) * 0.9);
        }
      }
    }
    const b = world.beacon;
    const beaconDist = Math.hypot(cx - (b.x + 0.5), cy - (b.y + 0.5));
    if (beaconDist < 8) light = Math.max(light, (1 - beaconDist / 8) * (world.beacon.lit ? 1 : 0.55));
    return clamp(light, 0, 1);
  }

  drawBlock(ctx, id, def, x, y, sx, sy, wear, world) {
    const c = def.colors;
    const h = hash2(x, y, 7);
    ctx.fillStyle = c.base;
    ctx.fillRect(sx, sy, TILE, TILE);

    // Top lip catches the sky.
    if (world.get(x, y - 1) === AIR || y <= world.surfaceAt(x)) {
      ctx.fillStyle = c.top;
      ctx.fillRect(sx, sy, TILE, 4);
      ctx.fillStyle = this.shade(c.base, 1.14);
      ctx.fillRect(sx, sy + 4, TILE, 2);
    }
    ctx.fillStyle = c.dark;
    ctx.fillRect(sx, sy + TILE - 3, TILE, 3);
    ctx.fillRect(sx + TILE - 2, sy, 2, TILE);

    // Speckle: three deterministic flecks, plus gold glints on ore.
    ctx.fillStyle = c.speck;
    const count = id === STAR_GOLD ? 5 : 3;
    for (let i = 0; i < count; i += 1) {
      const fx = Math.floor(hash2(x * 3 + i, y, 19) * (TILE - 6)) + 3;
      const fy = Math.floor(hash2(x, y * 5 + i, 23) * (TILE - 10)) + 5;
      const s = id === STAR_GOLD ? 3 : 2;
      ctx.globalAlpha = id === ORE ? 0.95 : 0.5;
      ctx.fillRect(sx + fx, sy + fy, s, s);
    }
    ctx.globalAlpha = 1;

    if (id === STAR_GOLD) {
      const shimmer = 0.35 + 0.25 * Math.sin(this.time * 3 + x * 0.7 + y);
      ctx.globalAlpha = shimmer;
      ctx.fillStyle = '#fff8d8';
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy + 3);
      ctx.lineTo(sx + TILE - 5, sy + TILE - 7);
      ctx.lineTo(sx + TILE - 7, sy + TILE - 3);
      ctx.lineTo(sx + 5, sy + 7);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255, 240, 170, 0.8)';
      ctx.strokeRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3);
    }

    if (id === GLOWCAP) {
      ctx.fillStyle = 'rgba(127, 224, 166, 0.16)';
      ctx.beginPath();
      ctx.arc(sx + TILE / 2, sy + TILE / 2, TILE * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c4438';
      ctx.fillRect(sx + TILE / 2 - 2, sy + TILE - 9, 4, 7);
      ctx.fillStyle = '#9bf2bd';
      ctx.beginPath();
      ctx.ellipse(sx + TILE / 2, sy + TILE - 10, 7, 5, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#d8ffe8';
      ctx.fillRect(sx + TILE / 2 - 3, sy + TILE - 13, 1.5, 1.5);
    }

    // Weathering: dark fissures widen as the block's time runs out.
    if (wear > 0.2) {
      ctx.strokeStyle = `rgba(24, 20, 24, ${0.25 + wear * 0.55})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const baseY = sy + 6 + hash2(x, y, 41) * 10;
      ctx.moveTo(sx + 3, sy + 3 + hash2(x, y, 43) * 8);
      ctx.lineTo(sx + TILE * 0.4, baseY);
      ctx.lineTo(sx + TILE * 0.55, sy + TILE - 5);
      ctx.stroke();
      if (wear > 0.55) {
        ctx.beginPath();
        ctx.moveTo(sx + TILE - 4, sy + 4);
        ctx.lineTo(sx + TILE * 0.62, baseY + 4);
        ctx.lineTo(sx + TILE - 6, sy + TILE - 3);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(230, 220, 205, ${wear * 0.18})`;
      ctx.fillRect(sx, sy, TILE, TILE);
    }
    if (id === ASH) {
      ctx.fillStyle = 'rgba(255, 250, 240, 0.06)';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(sx + hash2(x + i, y, 53) * TILE, sy + hash2(x, y + i, 59) * TILE, 3, 2);
      }
    }
  }

  drawSeal(ctx, x, y, sx, sy) {
    const pulse = 0.55 + 0.25 * Math.sin(this.time * 2.4 + x * 0.9 + y * 0.6);
    ctx.strokeStyle = `rgba(255, 218, 116, ${pulse * 0.55})`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3);
    ctx.fillStyle = `rgba(255, 214, 110, ${pulse * 0.13})`;
    ctx.fillRect(sx, sy, TILE, TILE);
    ctx.fillStyle = `rgba(255, 240, 190, ${pulse})`;
    ctx.fillRect(sx + 3, sy + 3, 2, 2);
    ctx.fillRect(sx + TILE - 5, sy + TILE - 5, 2, 2);
  }

  drawBeacon(world, x, y, player) {
    const ctx = this.ctx;
    const b = world.beacon;
    const lit = b.lit;
    const sx = x * TILE;
    const sy = y * TILE;
    const pulse = 0.6 + 0.4 * Math.sin(this.time * (lit ? 4 : 1.6));
    ctx.save();
    ctx.translate(sx + TILE / 2, sy + TILE);
    // Base
    ctx.fillStyle = '#262a3a';
    ctx.beginPath();
    ctx.moveTo(-TILE * 0.85, 0);
    ctx.lineTo(-TILE * 0.55, -TILE * 0.55);
    ctx.lineTo(TILE * 0.55, -TILE * 0.55);
    ctx.lineTo(TILE * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3b4157';
    ctx.fillRect(-TILE * 0.45, -TILE * 1.7, TILE * 0.9, TILE * 1.2);
    ctx.fillStyle = '#1d2130';
    ctx.fillRect(-TILE * 0.28, -TILE * 1.6, TILE * 0.56, TILE * 1.05);
    // Core
    const glow = ctx.createRadialGradient(0, -TILE * 1.1, 1, 0, -TILE * 1.1, TILE * 1.4);
    glow.addColorStop(0, lit ? `rgba(255, 243, 190, ${0.9})` : `rgba(255, 210, 100, ${0.45 + pulse * 0.2})`);
    glow.addColorStop(0.5, lit ? 'rgba(255, 190, 80, 0.4)' : 'rgba(200, 140, 60, 0.2)');
    glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -TILE * 1.05, TILE * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lit ? '#fff6cf' : '#f3c465';
    ctx.beginPath();
    ctx.arc(0, -TILE * 1.05, lit ? 5 + pulse * 2 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Prongs
    ctx.strokeStyle = '#d8a63c';
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * TILE * 0.55, 0);
      ctx.lineTo(side * TILE * 0.7, -TILE * 2.4);
      ctx.lineTo(side * TILE * 0.35, -TILE * 2.65);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 225, 150, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -TILE * 1.05, TILE * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    if (lit) {
      ctx.globalAlpha = 0.2 + pulse * 0.15;
      ctx.fillStyle = '#ffe9a4';
      ctx.beginPath();
      ctx.arc(0, -TILE * 1.05, TILE * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawBeam(world, player) {
    const ctx = this.ctx;
    const b = world.beacon;
    const cx = (b.x + 0.5) * TILE;
    const baseY = (b.y + 0.1) * TILE - TILE * 1.1;
    const topY = baseY - this.height * 2;
    const wobble = Math.sin(this.time * 1.7) * 7;

    const halo = ctx.createRadialGradient(cx, baseY, 4, cx, baseY, TILE * 6);
    halo.addColorStop(0, 'rgba(255, 240, 190, 0.65)');
    halo.addColorStop(0.4, 'rgba(255, 200, 100, 0.2)');
    halo.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - TILE * 6, baseY - TILE * 6, TILE * 12, TILE * 12);

    const layers = [
      { spread: 46, alpha: 0.16, width: 14 },
      { spread: 24, alpha: 0.3, width: 7 },
    ];
    for (const layer of layers) {
      const grad = ctx.createLinearGradient(0, baseY, 0, topY);
      grad.addColorStop(0, `rgba(255, 240, 190, ${layer.alpha + 0.15})`);
      grad.addColorStop(0.45, `rgba(255, 214, 120, ${layer.alpha})`);
      grad.addColorStop(1, 'rgba(255, 214, 120, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - layer.width, baseY);
      ctx.lineTo(cx + layer.width, baseY);
      ctx.lineTo(cx + layer.spread + wobble, topY);
      ctx.lineTo(cx - layer.spread + wobble, topY);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = 0; i < 14; i += 1) {
      const t = ((this.time * (0.06 + i * 0.011) + i * 0.137) % 1);
      const rise = t * t * this.height * 1.15;
      const drift = Math.sin(this.time * 0.9 + i * 1.7) * (10 + t * 26);
      ctx.fillStyle = `rgba(255, 242, 196, ${(1 - t) * 0.85})`;
      ctx.fillRect(cx + drift, baseY - rise, 2 + (i % 2), 2 + (i % 2));
    }
  }

  drawPlayer(player, world) {
    const ctx = this.ctx;
    const bx = player.x * TILE;
    const by = player.y * TILE;
    const bob = player.onGround ? Math.sin(player.walkPhase) * 1.2 : 0;
    const facing = player.facing;
    ctx.save();
    ctx.translate(bx, by + bob);

    // Lantern light pool on the ground.
    const lamp = ctx.createRadialGradient(facing * 14, -12, 2, facing * 14, -12, TILE * 4);
    lamp.addColorStop(0, 'rgba(255, 205, 120, 0.28)');
    lamp.addColorStop(1, 'rgba(255, 205, 120, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(-TILE * 4, -TILE * 4, TILE * 8, TILE * 8);

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const swing = player.onGround && Math.abs(player.vx) > 0.5 ? Math.sin(player.walkPhase) * 4 : 0;
    // Legs
    ctx.fillStyle = '#2d3242';
    ctx.fillRect(-7, -12, 5, 12 + swing * 0.3);
    ctx.fillRect(2, -12, 5, 12 - swing * 0.3);
    ctx.fillStyle = '#1c1f2a';
    ctx.fillRect(-8, -3, 7, 3);
    ctx.fillRect(1, -3, 7, 3);
    // Cloak body
    ctx.fillStyle = '#434b63';
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-7, -34);
    ctx.lineTo(7, -34);
    ctx.lineTo(11, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#586280';
    ctx.fillRect(-8, -33, 16, 4);
    // Scarf, the one warm thing on them
    ctx.fillStyle = '#d9784e';
    ctx.fillRect(-8, -35, 16, 4);
    ctx.fillRect(-8, -32, 4, 8 + Math.abs(player.vx) * 0.8);
    // Head and hood
    ctx.fillStyle = '#d9b48c';
    ctx.fillRect(-6, -44, 12, 10);
    ctx.fillStyle = '#353b4e';
    ctx.beginPath();
    ctx.moveTo(-8, -45);
    ctx.lineTo(0, -50);
    ctx.lineTo(8, -45);
    ctx.lineTo(7, -40);
    ctx.lineTo(-7, -40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#15151c';
    ctx.fillRect(facing > 0 ? 1 : -5, -42, 2, 2);
    ctx.fillRect(facing > 0 ? 5 : -7, -42, 2, 2);
    // Arm + pick
    ctx.strokeStyle = '#b08464';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(facing * 6, -30);
    ctx.lineTo(facing * 15, -25 + (player.mining ? Math.sin(this.time * 18) * 4 : 0));
    ctx.stroke();
    ctx.strokeStyle = '#8b8f9c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(facing * 15, -25);
    ctx.lineTo(facing * 26, -33);
    ctx.stroke();
    ctx.strokeStyle = '#c9a45c';
    ctx.beginPath();
    ctx.moveTo(facing * 22, -36);
    ctx.lineTo(facing * 30, -31);
    ctx.stroke();
    // Lantern
    const lx = -facing * 10;
    const ly = -20 + Math.sin(this.time * 2.2) * 1.5;
    ctx.fillStyle = '#2a2d3a';
    ctx.fillRect(lx - 3, ly - 3, 6, 8);
    ctx.fillStyle = '#ffd584';
    ctx.fillRect(lx - 2, ly - 2, 4, 5);
    ctx.fillStyle = 'rgba(255, 220, 150, 0.18)';
    ctx.beginPath();
    ctx.arc(lx, ly, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawParticles(particles) {
    const ctx = this.ctx;
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = p.size;
      ctx.fillRect(p.x * TILE, p.y * TILE, s, s);
    }
    ctx.globalAlpha = 1;
  }

  drawCursor(world, player, state) {
    if (!state.mouseTile) return;
    const { x, y } = state.mouseTile;
    if (!world.inBounds(x, y)) return;
    const ctx = this.ctx;
    const sx = x * TILE;
    const sy = y * TILE;
    const reach = player.canReach(x, y);
    const placeable = state.placing ? player.canPlace(world, x, y) : false;
    const mineable = player.canMine(world, x, y);
    ctx.lineWidth = 2;
    ctx.strokeStyle = !reach ? 'rgba(255,255,255,0.18)'
      : state.placing ? (placeable ? 'rgba(255,225,150,0.95)' : 'rgba(255,120,90,0.8)')
        : mineable ? 'rgba(255,248,230,0.8)' : 'rgba(255,255,255,0.25)';
    ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    if (mineable && !state.placing) {
      ctx.strokeStyle = 'rgba(20,18,22,0.35)';
      ctx.beginPath();
      ctx.moveTo(sx + TILE - 8, sy + 5);
      ctx.lineTo(sx + TILE - 5, sy + 8);
      ctx.moveTo(sx + TILE - 5, sy + 5);
      ctx.lineTo(sx + TILE - 8, sy + 8);
      ctx.stroke();
    }
    if (player.mining) {
      const p = Math.min(1, player.mining.progress / player.mining.hardness);
      ctx.fillStyle = 'rgba(10,9,14,0.65)';
      ctx.fillRect(sx + 2, sy - 6, TILE - 4, 4);
      ctx.fillStyle = COLOR.gold;
      ctx.fillRect(sx + 2, sy - 6, (TILE - 4) * p, 4);
    }
  }

  drawAsh(dt, horizon) {
    const ctx = this.ctx;
    for (const p of this.ash) {
      p.y += p.speed * dt;
      p.x += (p.drift + Math.sin(this.time * 0.7 + p.y * 0.01) * 6) * dt;
      if (p.y > this.height + 6) {
        p.y = -6;
        p.x = Math.random() * this.width;
      }
      if (p.x < -6) p.x = this.width + 6;
      if (p.x > this.width + 6) p.x = -6;
      ctx.globalAlpha = p.alpha * 0.55;
      ctx.fillStyle = p.y > horizon - 20 ? '#cbbfb2' : '#e0cfc0';
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawVignette(world, player, cam) {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(
      this.width / 2, this.height / 2, this.height * 0.3,
      this.width / 2, this.height / 2, this.height * 0.95,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(5,4,9,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Warm dust at the surface, colder black below.
    if (player.y > world.surfaceAt(player.x) + 8) {
      const cold = ctx.createLinearGradient(0, 0, 0, this.height);
      cold.addColorStop(0, 'rgba(10,12,24,0.24)');
      cold.addColorStop(1, 'rgba(4,6,14,0.5)');
      ctx.fillStyle = cold;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
}

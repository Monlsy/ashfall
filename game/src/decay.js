// Entropy: the one rule ASHFALL bends. Every unsealed block slowly climbs its
// weathering chain — moss to loam to silt to ash to nothing — faster where the
// air can reach it, slower in the cold deep. Star-gold seals a small field
// around itself, and only that field is exempt.

import { AIR, ASH, BEACON, BLOCKS, SEAL_RADIUS, STAR_GOLD } from './constants.js';
import { hash2 } from './rng.js';

const NEIGHBOURS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

let events = [];
let warning = { count: 0, max: 0, nearest: 99 };

export function resetWeatherEvents() {
  events = [];
}

export function takeWeatherEvents() {
  const out = events;
  events = [];
  return out;
}

export function weatherState() {
  return warning;
}

// Exposed tiles weather at full speed; buried ones only crumble very slowly.
function exposure(world, x, y) {
  for (let i = 0; i < NEIGHBOURS.length; i += 1) {
    const nx = x + NEIGHBOURS[i][0];
    const ny = y + NEIGHBOURS[i][1];
    if (!world.inBounds(nx, ny) || world.get(nx, ny) === AIR) return 1;
  }
  return 0.055;
}

export function updateWeather(world, dt) {
  if (dt <= 0) return;
  world.time += dt;
  // A slow escalation: the longer you take, the hungrier the air gets.
  const pressure = Math.min(2.2, 1 + world.time / 420);
  let riskCount = 0;
  let riskMax = 0;
  let nearest = 99;

  for (let y = 0; y < world.h; y += 1) {
    for (let x = 0; x < world.w; x += 1) {
      const i = y * world.w + x;
      const id = world.tiles[i];
      if (id === AIR || world.sealed[i]) continue;
      const def = BLOCKS[id];
      if (!def || def.immortal || def.next === 0) continue;
      const rate = def.rate;
      if (!rate) continue;

      const depth = Math.max(0, y - world.surface[x]);
      const depthFactor = depth > 55 ? 0.45 : depth > 30 ? 0.75 : 1;
      const jitter = 0.75 + hash2(x, y, 71) * 0.5;
      world.wear[i] += (dt / rate) * exposure(world, x, y) * depthFactor * jitter * pressure;

      if (world.wear[i] > 0.35) {
        const px = world.playerX ?? 0;
        const py = world.playerY ?? 0;
        const dx = Math.abs(x - px);
        const dy = Math.abs(y - py);
        if (dx <= 11 && dy <= 8) {
          riskCount += 1;
          if (world.wear[i] > riskMax) riskMax = world.wear[i];
          const d = dx + dy;
          if (d < nearest) nearest = d;
        }
      }

      if (world.wear[i] >= 1) {
        const next = def.next;
        world.wear[i] -= 1;
        if (next === AIR) {
          world.tiles[i] = AIR;
          world.wear[i] = 0;
          world.solidCount -= 1;
          events.push({ type: 'gone', x, y, from: id });
        } else {
          world.tiles[i] = next;
          world.wear[i] = 0;
          events.push({ type: 'shift', x, y, from: id, to: next });
        }
      }
    }
  }

  warning = { count: riskCount, max: riskMax, nearest };
}

// Stage helpers for the renderer and HUD.
export function decayStage(world, x, y) {
  const i = y * world.w + x;
  return world.sealed[i] ? 0 : world.wear[i];
}

export function isSealed(world, x, y) {
  if (!world.inBounds(x, y)) return false;
  return world.sealed[y * world.w + x] === 1;
}

// The field of a freshly placed star-gold block, for a placement puff.
export function sealField(world, x, y) {
  const out = [];
  for (let dy = -SEAL_RADIUS; dy <= SEAL_RADIUS; dy += 1) {
    for (let dx = -SEAL_RADIUS; dx <= SEAL_RADIUS; dx += 1) {
      const sx = x + dx;
      const sy = y + dy;
      if (world.inBounds(sx, sy) && world.get(sx, sy) !== AIR) out.push({ x: sx, y: sy });
    }
  }
  return out;
}

export const IMMORTAL = new Set([STAR_GOLD, BEACON]);
export const ASH_ID = ASH;

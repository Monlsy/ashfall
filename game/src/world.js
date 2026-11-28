// The world: a seeded column of hills over a deep shale crust, cut with caves,
// salted with star-gold veins, and crowned with the Eternal Beacon. It owns the
// tile arrays and the seal field; the weathering itself lives in decay.js.

import {
  AIR, ASH, BEACON, BLOCKS, CRACKSTONE, DECAY_VALUE, DIRT, GLOWCAP, GRASS, ORE,
  SAND, SEAL_RADIUS, STAR_GOLD, START_X, STONE, WORLD_FLOOR, WORLD_H, WORLD_W,
} from './constants.js';
import { hash2, makeNoise1, makeNoise2, mulberry32, octave1 } from './rng.js';

export class World {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.w = WORLD_W;
    this.h = WORLD_H;
    this.tiles = new Uint8Array(this.w * this.h);
    this.wear = new Float32Array(this.w * this.h);
    this.sealed = new Uint8Array(this.w * this.h);
    this.surface = new Int16Array(this.w);
    this.solidCount = 0;
    this.initialSolid = 1;
    this.oreSeeded = 0;
    this.glowSeeded = 0;
    this.beacon = { x: START_X, y: 0, lit: false };
    this.spawn = { x: START_X - 4, y: 0 };
    this.voidY = WORLD_FLOOR + 1;
    this.rand = mulberry32(this.seed);
    this.time = 0;
    this.generate();
  }

  idx(x, y) {
    return y * this.w + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    if (!this.inBounds(x, y)) return AIR;
    return this.tiles[y * this.w + x];
  }

  isSolid(x, y) {
    const id = this.get(x, y);
    if (id === AIR) return false;
    return BLOCKS[id].solid === true;
  }

  set(x, y, id) {
    if (!this.inBounds(x, y)) return;
    const i = y * this.w + x;
    const before = this.tiles[i];
    if (before === id) return;
    if (before !== AIR) this.solidCount -= 1;
    if (id !== AIR) this.solidCount += 1;
    this.tiles[i] = id;
    this.wear[i] = 0;
    if (before === STAR_GOLD || before === BEACON || id === STAR_GOLD || id === BEACON) this.recomputeSeals();
  }

  surfaceAt(x) {
    const cx = Math.max(0, Math.min(this.w - 1, Math.floor(x)));
    return this.surface[cx];
  }

  // Depth under the local ground, in metres (one tile is one metre).
  depthAt(x, y) {
    return Math.max(0, Math.round(y - this.surfaceAt(x)));
  }

  generate() {
    const hills = makeNoise1(this.seed * 7 + 11);
    const detail = makeNoise1(this.seed * 13 + 3);
    const patches = makeNoise1(this.seed * 17 + 29);
    const caves = makeNoise2(this.seed * 31 + 5);
    const stoneTint = makeNoise2(this.seed * 43 + 17);

    for (let x = 0; x < this.w; x += 1) {
      let h = 32 + (octave1(hills, x * 0.022, 3) - 0.5) * 15 + (detail(x * 0.11) - 0.5) * 4;
      h = Math.max(23, Math.min(46, Math.round(h)));
      this.surface[x] = h;
      const sandy = patches(x * 0.045) > 0.66;
      const topBlock = sandy ? SAND : GRASS;
      for (let y = 0; y < this.h; y += 1) {
        let id = AIR;
        if (y === h) id = topBlock;
        else if (y > h && y <= h + (sandy ? 4 : 3)) id = sandy ? SAND : DIRT;
        else if (y > h && y <= WORLD_FLOOR) id = STONE;
        if (id === STONE && y > h + 9) {
          const cave = caves(x * 0.085, y * 0.085);
          const floorGuard = Math.min(1, Math.max(0, (y - (h + 9)) / 14));
          const band = stoneTint(x * 0.05, y * 0.05);
          if (cave > 0.52 && band > 0.28 && y < this.h - 3 && floorGuard > 0.1) id = AIR;
        }
        this.tiles[this.idx(x, y)] = id;
        if (id !== AIR) {
          this.solidCount += 1;
          // A little pre-existing wear makes the first collapse feel organic.
          this.wear[this.idx(x, y)] = hash2(x, y, this.seed) * 0.12;
        }
      }
    }

    // A handful of star-gold veins, well below the grass line.
    let guard = 0;
    while (this.oreSeeded < 16 && guard < 400) {
      guard += 1;
      const cx = 14 + Math.floor(this.rand() * (this.w - 28));
      const cy = 92 + Math.floor(this.rand() * (WORLD_FLOOR - 94));
      const count = 2 + Math.floor(this.rand() * 3);
      for (let i = 0; i < count && this.oreSeeded < 20; i += 1) {
        const ox = cx + Math.floor(this.rand() * 5) - 2;
        const oy = cy + Math.floor(this.rand() * 3) - 1;
        if (this.get(ox, oy) === STONE) {
          this.tiles[this.idx(ox, oy)] = ORE;
          this.oreSeeded += 1;
        }
      }
    }

    // Glowcaps cling to cave floors, a cold green counterpoint to all the ash.
    for (let x = 4; x < this.w - 4; x += 1) {
      for (let y = WORLD_FLOOR - 1; y > 50; y -= 1) {
        if (this.get(x, y) === AIR && this.get(x, y + 1) === STONE && this.rand() < 0.035) {
          this.tiles[this.idx(x, y)] = GLOWCAP;
          this.glowSeeded += 1;
        }
      }
    }

    this.carveBeacon();
    this.recount();
    this.initialSolid = this.solidCount;
    this.original = this.tiles.slice();
    this.recomputeSeals();
  }

  carveBeacon() {
    const cx = START_X;
    const ground = Math.max(...this.surface.slice(cx - 8, cx + 9));
    for (let x = cx - 9; x <= cx + 9; x += 1) {
      const h = ground;
      this.surface[x] = h;
      for (let y = 0; y < this.h; y += 1) {
        const i = this.idx(x, y);
        let id = AIR;
        if (y === h) id = STONE;
        else if (y > h && y <= h + 3) id = DIRT;
        else if (y > h && y <= WORLD_FLOOR) id = STONE;
        this.tiles[i] = id;
        this.wear[i] = 0;
      }
    }
    const by = ground - 1;
    this.set(cx - 3, by, STAR_GOLD);
    this.set(cx - 2, by, STONE);
    this.set(cx, by, BEACON);
    this.set(cx + 1, by, STONE);
    this.set(cx + 2, by, STAR_GOLD);
    this.beacon.x = cx;
    this.beacon.y = by;
    // Two more gold studs seal the beacon's foot.
    this.set(cx - 1, ground - 2, STAR_GOLD);
    this.set(cx + 1, ground - 2, STAR_GOLD);
    this.set(cx - 4, by, AIR);
    this.set(cx - 4, by - 1, AIR);
    this.spawn = { x: cx - 5, y: by };
  }

  recount() {
    let solid = 0;
    for (let i = 0; i < this.tiles.length; i += 1) if (this.tiles[i] !== AIR) solid += 1;
    this.solidCount = solid;
  }

  recomputeSeals() {
    this.sealed.fill(0);
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        const id = this.tiles[this.idx(x, y)];
        if (id !== STAR_GOLD && id !== BEACON) continue;
        for (let dy = -SEAL_RADIUS; dy <= SEAL_RADIUS; dy += 1) {
          for (let dx = -SEAL_RADIUS; dx <= SEAL_RADIUS; dx += 1) {
            const sx = x + dx;
            const sy = y + dy;
            if (!this.inBounds(sx, sy)) continue;
            const i = this.idx(sx, sy);
            if (this.tiles[i] !== AIR) this.sealed[i] = 1;
          }
        }
      }
    }
  }

  // Fraction of the original solid world still standing; the HUD's slow clock.
  intact() {
    return Math.max(0, Math.min(1, this.solidCount / Math.max(1, this.initialSolid)));
  }

  // Weathering in the band the player lives in: the top ten metres. Weighted
  // by how far each block has turned, so the meter climbs before the holes do.
  entropy() {
    if (!this.original) return 0;
    let score = 0;
    let total = 0;
    for (let y = 0; y < Math.min(this.h, 60); y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        const i = y * this.w + x;
        if (this.original[i] === AIR) continue;
        if (y - this.surface[x] > 10) continue;
        total += 1;
        const id = this.tiles[i];
        if (id === AIR) {
          score += 1;
        } else if (!this.sealed[i] && BLOCKS[id] && !BLOCKS[id].immortal) {
          score += Math.min(1, (DECAY_VALUE[id] ?? 0) + this.wear[i] * 0.4);
        }
      }
    }
    return total ? score / total : 0;
  }

  starGoldOreLeft() {
    let n = 0;
    for (let i = 0; i < this.tiles.length; i += 1) if (this.tiles[i] === ORE) n += 1;
    return n;
  }

  // Aim helper shared by mining and the cursor highlight.
  blockAtPixel(px, py, tile) {
    return { x: Math.floor(px / tile), y: Math.floor(py / tile) };
  }
}

// Exported helpers used by the renderer for the far parallax ridges.
export function ridgeHeight(seed, x) {
  const n = makeNoise1(seed);
  return 0.35 + octave1(n, x * 0.03, 2) * 0.65;
}

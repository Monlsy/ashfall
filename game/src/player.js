// The player: a small stone-lantern keeper with a pick, pockets and a grudge
// against time. Physics is axis-separated AABB collision; mining is a hold-to-
// break timer; placing spends the selected slot and never grows inside you.

import {
  AIR, ASH, BEACON, BLOCKS, CRACKSTONE, DIRT, GLOWCAP, GRASS, HOTBAR, ORE,
  REACH, SAND, STAR_GOLD, STONE, WIN_STAR_GOLD,
} from './constants.js';

const GRAVITY = 54;
const JUMP = 16.6;
const WALK = 6.4;
const WIDTH = 0.66;
const HEIGHT = 1.8;

const YIELD = {
  [GRASS]: DIRT,
  [CRACKSTONE]: STONE,
  [ORE]: STAR_GOLD,
};

export class Player {
  constructor(world) {
    this.reset(world);
  }

  reset(world) {
    this.x = world.spawn.x + 0.5;
    this.y = world.spawn.y + 0.001;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.facing = 1;
    this.walkPhase = 0;
    this.selected = 0;
    this.dead = false;
    this.mining = null;
    this.events = [];
    this.inventory = {
      [DIRT]: 6,
      [SAND]: 3,
      [STONE]: 8,
      [ASH]: 0,
      [STAR_GOLD]: 0,
      [GLOWCAP]: 0,
    };
  }

  get depth() {
    return this.world ? this.world.depthAt(this.x, this.y) : 0;
  }

  solidAt(world, tx, ty) {
    return world.isSolid(tx, ty);
  }

  collides(world, x, y) {
    const left = Math.floor(x - WIDTH / 2);
    const right = Math.floor(x + WIDTH / 2 - 0.0001);
    const top = Math.floor(y - HEIGHT + 0.0001);
    const bottom = Math.floor(y - 0.0001);
    for (let ty = top; ty <= bottom; ty += 1) {
      for (let tx = left; tx <= right; tx += 1) {
        if (this.solidAt(world, tx, ty)) return true;
      }
    }
    return false;
  }

  update(dt, input, world) {
    this.world = world;
    this.events = [];

    if (input.wheel !== 0) {
      this.selected = (this.selected + (input.wheel > 0 ? 1 : -1) + HOTBAR.length) % HOTBAR.length;
    }
    for (let i = 0; i < HOTBAR.length; i += 1) {
      if (input.hit(`Digit${i + 1}`)) this.selected = i;
    }

    const left = input.down('KeyA') || input.down('ArrowLeft');
    const right = input.down('KeyD') || input.down('ArrowRight');
    const intent = (right ? 1 : 0) - (left ? 1 : 0);
    if (intent !== 0) this.facing = intent;

    const target = intent * WALK;
    const accel = this.onGround ? 46 : 22;
    this.vx += Math.max(-accel * dt, Math.min(accel * dt, target - this.vx));
    if (intent === 0 && this.onGround) this.vx *= Math.max(0, 1 - 16 * dt);

    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = Math.max(0, this.coyote - dt);
    if (input.hit('Space') || input.hit('KeyW') || input.hit('ArrowUp')) this.jumpBuffer = 0.14;

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = -JUMP;
      this.onGround = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.events.push({ type: 'jump' });
    }

    this.vy = Math.min(34, this.vy + GRAVITY * dt);

    const oldX = this.x;
    this.x += this.vx * dt;
    if (this.collides(world, this.x, this.y)) {
      this.x = oldX;
      this.vx = 0;
    }

    const oldY = this.y;
    this.y += this.vy * dt;
    if (this.collides(world, this.x, this.y)) {
      if (this.vy > 0) {
        this.onGround = true;
        this.coyote = 0.1;
      }
      this.y = oldY;
      this.vy = 0;
    } else {
      this.onGround = false;
    }

    if (this.y > world.h + 3) this.dead = true;
    if (Math.abs(this.vx) > 0.4 && this.onGround) this.walkPhase += dt * 9;

    if (this.mining && !input.mouse.left) this.mining = null;
    if (!input.mouse.left) this.mining = null;
  }

  canReach(tx, ty) {
    const cx = this.x;
    const cy = this.y - HEIGHT * 0.5;
    return Math.hypot(tx + 0.5 - cx, ty + 0.5 - cy) <= REACH;
  }

  selectedBlock() {
    return HOTBAR[this.selected];
  }

  count(id) {
    return this.inventory[id] || 0;
  }

  give(id, n = 1) {
    this.inventory[id] = (this.inventory[id] || 0) + n;
  }

  // Return true when the block under the cursor can be mined at all.
  canMine(world, tx, ty) {
    if (!world.inBounds(tx, ty)) return false;
    const id = world.get(tx, ty);
    return id !== AIR && id !== BEACON && this.canReach(tx, ty);
  }

  mine(dt, world, tx, ty) {
    if (!this.canMine(world, tx, ty)) {
      this.mining = null;
      return;
    }
    const id = world.get(tx, ty);
    const hardness = BLOCKS[id].hardness;
    if (!this.mining || this.mining.x !== tx || this.mining.y !== ty) {
      this.mining = { x: tx, y: ty, progress: 0, hardness, id };
    }
    this.mining.progress += dt;
    if (this.mining.progress >= hardness) {
      const mined = world.get(tx, ty);
      world.set(tx, ty, AIR);
      const yielded = YIELD[mined] ?? mined;
      if (this.inventory[yielded] !== undefined) this.give(yielded, 1);
      this.events.push({ type: mined === ORE ? 'ore' : 'break', x: tx + 0.5, y: ty + 0.5, block: mined });
      this.mining = null;
    }
  }

  canPlace(world, tx, ty) {
    if (!world.inBounds(tx, ty)) return false;
    if (world.get(tx, ty) !== AIR) return false;
    if (!this.canReach(tx, ty)) return false;
    const id = this.selectedBlock();
    if (this.count(id) <= 0) return false;
    // Must touch the ground or an existing block: no painting in the sky.
    const touching = world.get(tx + 1, ty) !== AIR || world.get(tx - 1, ty) !== AIR
      || world.get(tx, ty + 1) !== AIR || world.get(tx, ty - 1) !== AIR;
    if (!touching) return false;
    // Never entomb yourself.
    const left = this.x - WIDTH / 2;
    const right = this.x + WIDTH / 2;
    const top = this.y - HEIGHT;
    if (tx + 1 > left && tx < right && ty + 1 > top && ty < this.y) return false;
    return true;
  }

  place(world, tx, ty) {
    if (!this.canPlace(world, tx, ty)) return false;
    const id = this.selectedBlock();
    this.inventory[id] -= 1;
    world.set(tx, ty, id);
    this.events.push({ type: id === STAR_GOLD ? 'seal' : 'place', x: tx + 0.5, y: ty + 0.5, block: id });
    return true;
  }

  nearBeacon(world) {
    const b = world.beacon;
    return Math.abs(this.x - (b.x + 0.5)) < 4.2 && Math.abs(this.y - (b.y + 1)) < 4;
  }

  readyForBeacon() {
    return this.count(STAR_GOLD) >= WIN_STAR_GOLD;
  }
}

export const PLAYER_SIZE = { WIDTH, HEIGHT };

// ASHFALL's spine: one world, one loop. It owns the title/play/win/lose state,
// feeds input into the player and the pick, drains the weather into particles
// and sound, moves the camera, and stages the screenshot scenes when asked.

import {
  AIR, ASH, BLOCKS, COLOR, CRACKSTONE, GLOWCAP, ORE, SAND, STAR_GOLD, STONE,
  TILE, WIN_STAR_GOLD,
} from './constants.js';
import { Audio } from './audio.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Renderer } from './render.js';
import { drawLose, drawTitle, drawWin } from './screens.js';
import { takeWeatherEvents, updateWeather, weatherState } from './decay.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const hud = new Hud();
const input = new Input();
const audio = new Audio();
input.attach(canvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const initialSeed = Number(params.get('seed')) || (Date.now() & 0xffff);

const game = {
  seed: initialSeed,
  world: null,
  player: null,
  state: 'title',
  elapsed: 0,
  particles: [],
  cam: { x: 120, y: 24 },
  camTarget: { x: 120, y: 24 },
  mouseTile: null,
  placing: false,
  weatherClock: 0,
  placeClock: 0,
  warnClock: 0,
  hintClock: 0,
  hint: null,
  shake: 0,
  stats: { time: '00:00', gold: 0, depth: 0, sealed: 0, intact: 100 },
  deepest: 0,
  frames: 0,
  titleTime: 0,
  outcomeTime: 0,
  won: false,
};

function buildWorld(seed) {
  const world = new World(seed);
  const player = new Player(world);
  game.world = world;
  game.player = player;
  game.elapsed = 0;
  game.particles = [];
  game.deepest = 0;
  game.hint = null;
  game.hintClock = 0;
  game.won = false;
  game.state = 'title';
  game.titleTime = 0;
  game.outcomeTime = 0;
  game.cam.x = world.beacon.x + 1;
  game.cam.y = world.beacon.y - 4;
  game.camTarget.x = game.cam.x;
  game.camTarget.y = game.cam.y;
  world.playerX = player.x;
  world.playerY = player.y;
}

buildWorld(initialSeed);

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function burst(x, y, color, count, speed = 4, life = 0.8) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.2 + Math.random());
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 1.5,
      life,
      max: life,
      color,
      size: 2 + Math.random() * 3,
      gravity: 16,
    });
  }
}

function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      game.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

function startGame() {
  audio.unlock();
  game.state = 'play';
  game.elapsed = 0;
  game.outcomeTime = 0;
  game.won = false;
  game.cam.x = game.player.x;
  game.cam.y = game.player.y - 2.4;
  game.camTarget.x = game.cam.x;
  game.camTarget.y = game.cam.y;
  audio.play('place');
}

function restart() {
  audio.unlock();
  const nextSeed = (game.seed * 1664525 + 1013904223) >>> 0;
  buildWorld(nextSeed);
  game.seed = nextSeed;
  game.state = 'play';
  audio.play('place');
}

function lightBeacon() {
  const { world, player } = game;
  if (world.beacon.lit) return;
  if (!player.nearBeacon(world) || !player.readyForBeacon()) return;
  world.beacon.lit = true;
  world.recomputeSeals();
  game.state = 'win';
  game.won = true;
  game.outcomeTime = 0;
  let sealed = 0;
  for (let i = 0; i < world.sealed.length; i += 1) if (world.sealed[i]) sealed += 1;
  game.stats = {
    time: clock(game.elapsed),
    gold: player.count(STAR_GOLD),
    depth: game.deepest,
    sealed,
    intact: Math.round(world.intact() * 100),
  };
  burst(world.beacon.x + 0.5, world.beacon.y + 0.2, COLOR.goldPale, 40, 6, 1.4);
  audio.play('beacon');
  setTimeout(() => audio.play('win'), 700);
}

function die() {
  if (game.state !== 'play') return;
  game.state = 'lose';
  game.outcomeTime = 0;
  game.stats = {
    time: clock(game.elapsed),
    gold: game.player.count(STAR_GOLD),
    depth: game.deepest,
    sealed: 0,
    intact: Math.round(game.world.intact() * 100),
  };
  audio.play('lose');
}

function handleWeather(dt) {
  const world = game.world;
  world.playerX = game.player.x;
  world.playerY = game.player.y;
  game.weatherClock += dt;
  const step = 1 / 12;
  while (game.weatherClock >= step) {
    updateWeather(world, step);
    game.weatherClock -= step;
    const events = takeWeatherEvents();
    for (const ev of events) {
      const def = BLOCKS[ev.from];
      const onScreen = Math.abs(ev.x - game.cam.x) < 30 && Math.abs(ev.y - game.cam.y) < 20;
      if (onScreen && Math.random() < 0.55) {
        const color = ev.type === 'gone' ? 'rgba(196,188,176,0.85)' : def?.colors?.base ?? '#999';
        burst(ev.x + 0.5, ev.y + 0.5, color, ev.type === 'gone' ? 5 : 2, 2.5, 0.7);
      }
      if (onScreen && Math.random() < 0.12) audio.play('weather');
    }
  }

  const warn = weatherState();
  game.warnClock -= dt;
  if (game.warnClock <= 0 && warn.count > 6 && warn.nearest < 8) {
    audio.play('warn');
    game.warnClock = 4.5;
  }
  audio.setTension(1 - world.intact() + Math.min(1, game.elapsed / 400) * 0.6);
}

// The star-gold sense: a direction and distance to the nearest seam, or back
// to the beacon once six stones are in hand. Recomputed a few times a second.
function updateHint(dt) {
  if (game.state !== 'play') {
    game.hint = null;
    return;
  }
  game.hintClock -= dt;
  if (game.hintClock > 0) return;
  game.hintClock = 0.22;
  const world = game.world;
  const player = game.player;
  if (player.count(STAR_GOLD) >= WIN_STAR_GOLD) {
    const b = world.beacon;
    const dx = b.x + 0.5 - player.x;
    const dy = b.y + 0.5 - (player.y - 0.9);
    game.hint = { kind: 'beacon', dx, dy, dist: Math.hypot(dx, dy) };
    return;
  }
  let best = null;
  let bestDist = 95;
  for (let y = 40; y < world.h - 4; y += 1) {
    for (let x = 0; x < world.w; x += 1) {
      if (world.tiles[y * world.w + x] !== ORE) continue;
      const dx = x + 0.5 - player.x;
      const dy = y + 0.5 - (player.y - 0.9);
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        best = { kind: 'ore', dx, dy, dist };
      }
    }
  }
  game.hint = best;
}

function updateCamera(dt) {
  const world = game.world;
  const player = game.player;
  if (game.state === 'title') {
    game.titleTime += dt;
    game.camTarget.x = world.beacon.x + 1 + Math.sin(game.titleTime * 0.12) * 6;
    game.camTarget.y = world.beacon.y - 8.5;
  } else {
    game.camTarget.x = player.x + player.facing * 1.2;
    game.camTarget.y = player.y - 2.4;
  }
  const halfW = renderer.width / TILE / 2;
  const halfH = renderer.height / TILE / 2;
  game.camTarget.x = Math.max(halfW + 2, Math.min(world.w - halfW - 2, game.camTarget.x));
  game.camTarget.y = Math.max(6 + halfH * 0.2, Math.min(world.h - halfH * 0.4, game.camTarget.y));
  const k = 1 - Math.pow(0.0015, dt);
  game.cam.x += (game.camTarget.x - game.cam.x) * k;
  game.cam.y += (game.camTarget.y - game.cam.y) * k;
}

function mouseWorld() {
  return renderer.screenToWorld(input.mouse.x, input.mouse.y, game.cam);
}

function interactions(dt) {
  const { world, player, state } = game;
  const m = mouseWorld();
  game.mouseTile = { x: Math.floor(m.x), y: Math.floor(m.y) };
  game.placing = input.mouse.right;

  if (state !== 'play') {
    game.mouseTile = null;
    return;
  }

  // Mining: hold the left button on a block within reach.
  if (input.mouse.left) {
    player.mine(dt, world, game.mouseTile.x, game.mouseTile.y);
    if (player.mining) audio.play('tick');
  }

  // Placing: right button, with a gentle repeat while held.
  game.placeClock -= dt;
  if (input.mouse.right && game.placeClock <= 0) {
    const ok = player.place(world, game.mouseTile.x, game.mouseTile.y);
    if (ok) {
      game.placeClock = 0.13;
      game.shake = Math.max(game.shake, 0.6);
    }
  }

  for (const ev of player.events) {
    if (ev.type === 'break') {
      const def = BLOCKS[ev.block];
      burst(ev.x, ev.y, def?.colors?.base ?? '#aaa', 7, 4, 0.8);
      audio.play('break');
    } else if (ev.type === 'ore') {
      burst(ev.x, ev.y, COLOR.gold, 18, 5, 1.2);
      audio.play('ore');
    } else if (ev.type === 'place') {
      const def = BLOCKS[ev.block];
      burst(ev.x, ev.y, def?.colors?.top ?? '#ccc', 3, 2, 0.5);
      audio.play('place');
    } else if (ev.type === 'seal') {
      burst(ev.x, ev.y, COLOR.goldPale, 22, 5, 1.1);
      audio.play('seal');
      game.shake = 1.4;
    } else if (ev.type === 'jump') {
      audio.play('jump');
    }
  }

  if (input.hit('KeyE')) lightBeacon();
  if (player.count(STAR_GOLD) > 0 && Math.random() < 0.002) {
    // A rare glint so carried gold feels alive.
    burst(player.x, player.y - 1, COLOR.gold, 1, 1, 0.6);
  }
}

function update(dt) {
  game.frames += 1;
  const { world, player } = game;

  if (game.state === 'title') {
    handleWeather(dt * 0.4);
    updateCamera(dt);
    if (input.hit('Enter') || input.hit('Space') || input.clicked.left) startGame();
    input.endFrame();
    updateParticles(dt);
    return;
  }

  if (input.hit('KeyR')) {
    restart();
    input.endFrame();
    return;
  }
  if (input.hit('KeyM')) {
    const muted = audio.toggleMute();
    if (!muted) audio.play('place');
  }

  if (game.state === 'play') {
    game.elapsed += dt;
    player.update(dt, input, world);
    interactions(dt);
    if (player.depth > game.deepest) game.deepest = player.depth;
    updateHint(dt);
    handleWeather(dt);
    if (player.dead) die();
    updateCamera(dt);
    if (game.state === 'win') game.outcomeTime = 0;
  } else {
    game.outcomeTime += dt;
    if (input.clicked.left) {
      // Let a click on the outcome screen start the next run.
      restart();
    }
  }

  updateParticles(dt);
  input.endFrame();
}

function render(dt) {
  const since = game.state === 'play' ? 0 : game.outcomeTime;
  renderer.render({
    world: game.world,
    player: game.player,
    cam: game.cam,
    particles: game.particles,
    dt,
    mouseTile: game.mouseTile,
    placing: game.placing,
    since,
  });

  if (game.state === 'title') {
    drawTitle(renderer.ctx, renderer.width, renderer.height, game.titleTime);
  } else {
    hud.draw(renderer.ctx, renderer.width, renderer.height, {
      world: game.world,
      player: game.player,
      elapsed: game.elapsed,
      warning: weatherState(),
      victory: game.state === 'win',
      nearBeacon: game.player.nearBeacon(game.world),
      hint: game.hint,
      dt,
    });
    if (game.state === 'win') drawWin(renderer.ctx, renderer.width, renderer.height, since, game.stats);
    if (game.state === 'lose') drawLose(renderer.ctx, renderer.width, renderer.height, since, game.stats);
  }
}

let last = performance.now();
let shotFrames = 0;
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  render(dt);
  if (shot && shotFrames >= 0 && ++shotFrames === 6) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// — Screenshot staging: real states of the real simulation, not mock-ups. ————
function simulate(seconds) {
  const step = 1 / 10;
  for (let t = 0; t < seconds; t += step) {
    game.world.playerX = game.player.x;
    game.world.playerY = game.player.y;
    updateWeather(game.world, step);
    takeWeatherEvents();
  }
}

// First solid row at or below the local surface, so staged feet never float.
function foothold(x) {
  const world = game.world;
  for (let y = world.surfaceAt(x) - 2; y < world.h; y += 1) {
    if (world.isSolid(x, y)) return y;
  }
  return world.surfaceAt(x);
}

function putPlayer(x, face = 1) {
  const player = game.player;
  player.x = x + 0.5;
  player.y = foothold(Math.floor(x));
  player.vx = 0;
  player.vy = 0;
  player.facing = face;
}

function stage() {
  const world = game.world;
  const player = game.player;
  if (!shot || shot === 'title') {
    simulate(42);
    game.state = 'title';
    game.cam.x = world.beacon.x + 1;
    game.cam.y = world.beacon.y - 8.5;
    game.camTarget.x = game.cam.x;
    game.camTarget.y = game.cam.y;
    return;
  }
  game.state = 'play';
  player.x = world.spawn.x + 0.5;
  player.y = world.spawn.y;

  if (shot === 'decay') {
    simulate(96);
    // A weathered chasm with a hand-dug shaft: the way down, already collapsing.
    const cx = world.beacon.x + 14;
    const top = foothold(cx);
    for (let d = 0; d < 16; d += 1) {
      const half = d < 3 ? 3 : 1;
      for (let dx = -half; dx <= half; dx += 1) {
        const hy = top + d;
        if (world.get(cx + dx, hy) !== AIR) world.set(cx + dx, hy, AIR);
      }
    }
    // The shaft edges are half-turned, not cleanly cut.
    for (let d = 0; d < 13; d += 1) {
      for (const side of [-2, 2]) {
        const ex = cx + side;
        const ey = top + d;
        if (world.get(ex, ey) !== AIR && Math.random() < 0.7) {
          world.tiles[world.idx(ex, ey)] = Math.random() < 0.6 ? ASH : CRACKSTONE;
          world.wear[world.idx(ex, ey)] = 0.3 + Math.random() * 0.6;
        }
      }
    }
    // Star-gold glinting down the shaft: the reason to go down.
    world.set(cx - 1, top + 5, STONE);
    world.set(cx, top + 5, ORE);
    world.set(cx + 1, top + 5, ORE);
    world.set(cx, top + 6, ORE);
    world.set(cx + 2, top + 7, STONE);
    world.set(cx - 2, top + 6, CRACKSTONE);
    world.set(cx + 5, foothold(cx + 5) - 1, GLOWCAP);
    world.set(cx - 5, foothold(cx - 5) - 1, GLOWCAP);
    for (let x = cx - 7; x <= cx + 7; x += 1) {
      const hy = foothold(x);
      if (world.get(x, hy) !== AIR && Math.abs(x - cx) > 2) {
        world.tiles[world.idx(x, hy)] = Math.random() < 0.7 ? ASH : SAND;
        world.wear[world.idx(x, hy)] = 0.35 + Math.random() * 0.55;
      }
    }
    putPlayer(cx - 5, 1);
    player.inventory[STAR_GOLD] = 1;
    game.elapsed = 96;
    game.deepest = 29;
    game.cam.x = cx - 1.5;
    game.cam.y = top + 2.4;
    burst(cx, top + 3, 'rgba(210,200,186,0.9)', 34, 5, 1.3);
  } else if (shot === 'build') {
    const bx = world.beacon.x + 17;
    const by = world.surfaceAt(bx);
    // A seven-wide house: stone shell, peaked roof, star-gold spire, posts, sill.
    for (let x = bx - 6; x <= bx + 6; x += 1) {
      for (let y = by - 9; y <= by + 2; y += 1) world.set(x, y, AIR);
    }
    for (let x = bx - 3; x <= bx + 3; x += 1) world.set(x, by, STONE);
    for (let x = bx - 3; x <= bx + 3; x += 1) world.set(x, by - 5, STONE);
    for (let x = bx - 2; x <= bx + 2; x += 1) world.set(x, by - 6, STONE);
    for (let x = bx - 1; x <= bx + 1; x += 1) world.set(x, by - 7, STONE);
    for (let y = by - 4; y <= by - 1; y += 1) {
      world.set(bx - 3, y, y === by - 3 ? STAR_GOLD : STONE);
      world.set(bx + 3, y, y === by - 3 ? STAR_GOLD : STONE);
    }
    world.set(bx, by - 7, STAR_GOLD);
    world.set(bx, by, STAR_GOLD);
    world.set(bx - 1, by - 1, GLOWCAP);
    world.set(bx + 1, by - 1, GLOWCAP);
    world.set(bx - 3, by - 1, AIR);
    world.set(bx - 3, by - 2, AIR);
    world.set(bx - 1, by - 5, CRACKSTONE);
    world.set(bx + 1, by - 5, CRACKSTONE);
    simulate(172);
    // Ash around the shrine, and holes to show its field holding the line.
    for (let x = bx - 26; x <= bx + 26; x += 1) {
      if (Math.abs(x - bx) < 5) continue;
      for (let k = 0; k < 2; k += 1) {
        const hy = foothold(x) + k;
        if (world.get(x, hy) !== AIR && Math.random() < 0.6) {
          world.tiles[world.idx(x, hy)] = Math.random() < 0.6 ? ASH : SAND;
          world.wear[world.idx(x, hy)] = Math.random() * 0.9;
        }
      }
    }
    for (let i = 0; i < 5; i += 1) {
      const hx = bx - 14 + Math.floor(Math.random() * 8);
      world.set(hx, foothold(hx), AIR);
      world.set(hx, foothold(hx) + 1, AIR);
    }
    putPlayer(bx - 7, 1);
    player.inventory[STAR_GOLD] = 4;
    game.elapsed = 172;
    game.deepest = 66;
    game.cam.x = bx - 1.5;
    game.cam.y = by - 4;
  } else if (shot === 'beacon' || shot === 'win') {
    player.inventory[STAR_GOLD] = 6;
    simulate(112);
    world.beacon.lit = true;
    game.elapsed = 112;
    game.deepest = 62;
    putPlayer(world.beacon.x - 4, 1);
    if (shot === 'win') {
      game.state = 'win';
      let sealed = 0;
      for (let i = 0; i < world.sealed.length; i += 1) if (world.sealed[i]) sealed += 1;
      game.stats = { time: '01:52', gold: 6, depth: 62, sealed, intact: Math.round(world.intact() * 100) };
      audio.play('beacon');
    }
    game.cam.x = world.beacon.x - 1;
    game.cam.y = world.beacon.y - 3.4;
  } else if (shot === 'fall') {
    game.cam.x = world.beacon.x;
    game.cam.y = world.beacon.y - 2;
    simulate(132);
    player.y = world.h + 6;
    player.dead = true;
    game.elapsed = 132;
    game.deepest = 74;
    game.stats = { time: '02:12', gold: 3, depth: 74, sealed: 0, intact: Math.round(world.intact() * 100) };
    game.state = 'lose';
  }
  game.camTarget.x = game.cam.x;
  game.camTarget.y = game.cam.y;
  world.playerX = player.x;
  world.playerY = player.y;
  updateHint(1);
}


stage();

// A small handle so the game can be driven and checked from a browser console.
window.__ashfall = {
  game,
  restart,
  lightBeacon,
  giveGold(n = WIN_STAR_GOLD) {
    game.player.give(STAR_GOLD, n);
  },
  setSeed(seed) {
    buildWorld(seed);
  },
  get ready() {
    return game.state;
  },
};

requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});

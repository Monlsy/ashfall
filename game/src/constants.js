// ASHFALL — shared constants: the tile size, the world's size, every block's
// colour and its place in the weathering chain, and the tuning knobs that make
// the entropy readable. Nothing here touches the DOM.

export const TILE = 24;
export const WORLD_W = 240;
export const WORLD_H = 120;
export const START_X = 120;
// Terrain stops here; everything below is the open void.
export const WORLD_FLOOR = 108;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const SAND = 3;
export const STONE = 4;
export const ASH = 5;
export const ORE = 6;
export const STAR_GOLD = 7;
export const BEACON = 8;
export const CRACKSTONE = 9;
export const GLOWCAP = 10;

// next: the block a weathered block turns into. 0 ends the chain in nothing.
// rate: seconds, at full exposure, to weather one step of the chain.
// hardness: seconds of holding the mouse to break a block.
export const BLOCKS = [
  { id: AIR, name: 'air', solid: false, next: 0, rate: 0, hardness: 0, colors: null },
  { id: GRASS, name: 'moss', solid: true, next: DIRT, rate: 26, hardness: 0.18, colors: { base: '#5f8f45', top: '#88b45c', dark: '#3f6630', speck: '#a9cf6b' } },
  { id: DIRT, name: 'loam', solid: true, next: SAND, rate: 32, hardness: 0.24, colors: { base: '#6b4a35', top: '#835d43', dark: '#4b3225', speck: '#8f6a4d' } },
  { id: SAND, name: 'silt', solid: true, next: ASH, rate: 24, hardness: 0.20, colors: { base: '#c6a76d', top: '#e0c58c', dark: '#93794c', speck: '#f0dba8' } },
  { id: STONE, name: 'shale', solid: true, next: CRACKSTONE, rate: 60, hardness: 0.55, colors: { base: '#5a5d6b', top: '#767a88', dark: '#3e414c', speck: '#878b98' } },
  { id: ASH, name: 'ash', solid: true, next: AIR, rate: 14, hardness: 0.10, colors: { base: '#8b8781', top: '#a8a39b', dark: '#67635e', speck: '#bdb8af' } },
  { id: ORE, name: 'star-gold ore', solid: true, next: ASH, rate: 240, hardness: 0.9, colors: { base: '#535666', top: '#6e7282', dark: '#3a3d49', speck: '#ffd25e' }, glow: '#ffcf5a' },
  { id: STAR_GOLD, name: 'star-gold', solid: true, next: 0, rate: 0, hardness: 1.1, colors: { base: '#d8a63c', top: '#ffeaa0', dark: '#8e641c', speck: '#fff3bd' }, glow: '#ffdb74', immortal: true, seals: true },
  { id: BEACON, name: 'eternal beacon', solid: false, next: 0, rate: 0, hardness: Infinity, colors: { base: '#33394d', top: '#ffe9a4', dark: '#1d2130', speck: '#ffcf5a' }, glow: '#ffd76b', immortal: true, seals: true },
  { id: CRACKSTONE, name: 'fissured shale', solid: true, next: ASH, rate: 22, hardness: 0.4, colors: { base: '#6a6b6f', top: '#85868a', dark: '#4a4b50', speck: '#96979a' } },
  { id: GLOWCAP, name: 'glowcap', solid: false, next: ASH, rate: 45, hardness: 0.15, colors: { base: '#3c5548', top: '#7fe0a6', dark: '#284036', speck: '#b9ffd4' }, glow: '#7fe0a6' },
];

export const byId = (id) => BLOCKS[id];

export const SEAL_RADIUS = 2;

// The six blocks a player can carry and build with.
export const HOTBAR = [DIRT, SAND, STONE, ASH, STAR_GOLD, GLOWCAP];

export const REACH = 5.4;

export const COLOR = {
  skyTop: '#131523',
  skyMid: '#39293a',
  skyLow: '#7c4a41',
  haze: '#c07a55',
  gold: '#ffd25e',
  goldPale: '#fff0b8',
  warn: '#ff8a5c',
  ink: '#14131a',
  paper: '#efe3cd',
  dim: '#9a8f83',
  void: '#08070c',
  seal: '#ffd970',
};

export const WIN_STAR_GOLD = 6;

// How far along its decay each block already reads, for the entropy meter.
export const DECAY_VALUE = {
  [GRASS]: 0,
  [DIRT]: 0.16,
  [SAND]: 0.34,
  [ASH]: 0.72,
  [STONE]: 0,
  [CRACKSTONE]: 0.42,
  [ORE]: 0,
  [GLOWCAP]: 0.2,
  [STAR_GOLD]: 0,
  [BEACON]: 0,
};

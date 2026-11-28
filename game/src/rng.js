// Deterministic randomness: a seeded generator, smooth value noise for the
// terrain and caves, and a cheap integer hash the renderer uses to give every
// tile its own speckle pattern without storing one.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

export function makeNoise1(seed) {
  const rand = mulberry32(seed);
  const size = 512;
  const table = new Float32Array(size);
  for (let i = 0; i < size; i += 1) table[i] = rand();
  return (x) => {
    const i = Math.floor(x);
    const f = smooth(x - i);
    const a = table[((i % size) + size) % size];
    const b = table[((i + 1) % size + size) % size];
    return a + (b - a) * f;
  };
}

export function makeNoise2(seed) {
  const rand = mulberry32(seed);
  const size = 256;
  const table = new Float32Array(size * size);
  for (let i = 0; i < table.length; i += 1) table[i] = rand();
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = smooth(x - xi);
    const yf = smooth(y - yi);
    const at = (i, j) => table[(((j % size) + size) % size) * size + (((i % size) + size) % size)];
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    const top = a + (b - a) * xf;
    const bottom = c + (d - c) * xf;
    return top + (bottom - top) * yf;
  };
}

export function octave1(noise, x, octaves = 3) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise(x * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

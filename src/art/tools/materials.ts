import { Surface, clamp, fbm, hash, mix, noise, pick, type Shade } from './surface.ts';

export const SNOW = [0xffffff, 0xf1f6ff, 0xd8e4fa, 0xb4c8ee, 0x8ea6da, 0x6c83bd, 0x4f639c] as const;
export const OUTLINE = 0x2a2140;
export const WARM_STONE = [0x74707a, 0x857f86, 0x96908f, 0xa89f97, 0xb9aea0];
export const COOL_STONE = [0x4c5068, 0x575c76, 0x646a84, 0x717892, 0x7f87a0];
export const PLASTER = [0xb98f5a, 0xd0a86c, 0xdfba7e, 0xe8c78c, 0xf0d39b];
export const WOOD = [0x4a2226, 0x65302a, 0x7f3f2e, 0x9a5136, 0xb96d42];
export const OAK = [0x5b3a2c, 0x774c33, 0x94623d, 0xb07a4a, 0xc89459];
export const DOORS = {
  red: [0x4f1f24, 0x6d2a28, 0x86382c, 0x9f4a35],
  blue: [0x1d2f5c, 0x26427a, 0x315899, 0x4674b8],
  green: [0x1d4240, 0x27594f, 0x33725f, 0x4a8d72],
};
export const LEAVES = { green: [0xa9b04a, 0x7f9440, 0x56763c, 0x365536, 0x243c33], autumn: [0xf0b13f, 0xdb8a33, 0xb9642c, 0x8c4529, 0x5e2e28] };

// Cuba
export const SAND = [0xfff0c4, 0xf8e0a4, 0xeccb88, 0xd8b070, 0xb98c5a, 0x8f6a4c] as const;
export const PALM = [0xd4e06a, 0x9ac850, 0x62a446, 0x3f8042, 0x2a5e3c, 0x1d4436];
export const THATCH = [0xf4d894, 0xe0b868, 0xc4964c, 0x9c7038, 0x6e4a2e];
export const CLAY = [0x7c3428, 0xa04830, 0xc0603a, 0xd87c4c, 0xec9c68];
export const MARBLE = [0xb09a90, 0xc8b4a6, 0xdccab8, 0xecdfcc, 0xfaf2e2];
export const SEA_GREEN = [0xd8fbf0, 0x9cf0e4, 0x5cd8d4, 0x34b4c4, 0x2488b0, 0x1f5f94, 0x20406e] as const;

let tropical = false;
export const isTropical = () => tropical;
/** Paints something for a warm place, where no snow settles and no ice hangs, or for the village. */
export function inClimate<T>(warm: boolean, paint: () => T): T {
  const was = tropical;
  tropical = warm;
  try { return paint(); } finally { tropical = was; }
}

/** Uneven masonry: jittered blocks, rounded corners, lit from the top left. */
export function stone(pal: readonly number[], seed: number, rowH = 7, blockW = 12): Shade {
  const edge = (i: number, r: number) => Math.round(i * blockW + hash(i, r, seed) * blockW * 0.6 + (r & 1) * blockW * 0.4);
  const mortar = mix(pal[0], 0x2c2c48, 0.45);
  return (x, y) => {
    const r = Math.floor(y / rowH), v = y - r * rowH;
    let i = Math.floor(x / blockW) - 1;
    while (edge(i + 1, r) <= x) i++;
    const l = edge(i, r), u = x - l, w = edge(i + 1, r) - l;
    const corner = (u === 1 || u === w - 1) && (v === 1 || v === rowH - 1);
    if (u === 0 || v === 0 || corner) return mortar;
    const t = 0.15 + hash(i, r, seed + 5) * 0.55;
    const light = v === 1 || u === 1 ? 0.24 : v === rowH - 1 || u === w - 1 ? -0.2 : (noise(x / 3, y / 2, seed) - 0.5) * 0.25;
    return pick(pal, t + light);
  };
}

export function plaster(seed: number, pal: readonly number[] = PLASTER): Shade {
  return (x, y) => pick(pal, 0.28 + fbm(x / 11, y / 7, seed) * 0.72 - (hash(x, y, seed) > 0.97 ? 0.3 : 0));
}

export function planks(pal: readonly number[], seed: number, size = 5, vertical = true): Shade {
  return (x, y) => {
    const a = vertical ? x : y, b = vertical ? y : x;
    const i = Math.floor(a / size), u = a - i * size;
    if (u === 0) return pal[0];
    return pick(pal, 0.36 + hash(i, 0, seed) * 0.3 + (noise(a * 1.3, b / 9, seed) - 0.5) * 0.5 + (u === 1 ? 0.16 : 0));
  };
}

export function logs(seed: number): Shade {
  return (x, y) => {
    const u = ((y % 7) + 7) % 7;
    return pick(OAK, [0.05, 0.85, 0.7, 0.6, 0.5, 0.35, 0.2][u] + (noise(x / 9, y, seed) - 0.5) * 0.3);
  };
}

/** Hanging ice under an edge. */
export function icicles(s: Surface, x0: number, x1: number, edge: (x: number) => number, max: number, seed: number) {
  if (tropical) return;
  for (let x = Math.round(x0); x < x1; x++) {
    const h = hash(x, 1, seed);
    if (h < 0.42) continue;
    const len = Math.round(2 + (h - 0.42) ** 1.6 * 2.4 * max * (0.4 + noise(x / 9, 0, seed)));
    const y = Math.round(edge(x));
    for (let j = 0; j < len; j++) s.set(x, y + j, j > len * 0.7 ? SNOW[3] : j > len * 0.35 ? SNOW[1] : SNOW[2]);
    if (len > 5) for (let j = 0; j < len * 0.45; j++) s.set(x + 1, y + j, SNOW[3]);
  }
}

/** A soft lump of snow resting on a ledge whose top is y. */
export function snowCap(s: Surface, x0: number, x1: number, y: number | ((x: number) => number), thick: number, seed: number) {
  if (tropical) return;
  const w = x1 - x0;
  for (let x = Math.round(x0); x < x1; x++) {
    const base = Math.round(typeof y === 'number' ? y : y(x));
    const e = Math.min(x - x0 + 0.5, x1 - x - 0.5) / Math.min(w / 2, thick * 1.1);
    const round = Math.sqrt(clamp(1 - (1 - clamp(e)) ** 2));
    const top = Math.round(base - thick * round * (0.72 + noise(x / 6, 0, seed) * 0.45));
    const drip = Math.round(noise(x / 2.6, 3, seed) * 3.4 - 0.6);
    for (let j = top; j <= base + drip; j++) {
      const t = (j - top) / Math.max(1, base + drip - top);
      s.set(x, j, j === base + drip ? SNOW[4] : t > 0.72 ? SNOW[3] : t > 0.5 ? SNOW[2] : t > 0.28 ? SNOW[1] : SNOW[0]);
    }
  }
}

export type Circle = [x: number, y: number, r: number];

/** Puffy shapes: clouds, bushes, ivy, smoke, snow heaps. The palette runs light to dark. */
export function puff(s: Surface, circles: Circle[], pal: readonly number[], seed: number, rough = 0.35, alpha = 255) {
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    let best = -1, lit = 0;
    const wob = (noise(x / 3, y / 3, seed) - 0.5) * rough * 5;
    for (const [cx, cy, r] of circles) {
      const dx = x - cx, dy = y - cy, z = (r + wob) ** 2 - dx * dx - dy * dy;
      if (z > 0 && z > best) { best = z; lit = (dx * 0.45 + dy * 0.85) / r; }
    }
    if (best > 0) s.set(x, y, pick(pal, 0.4 + lit * 0.5 + (noise(x / 2.2, y / 1.8, seed + 9) - 0.5) * rough * 1.6), alpha);
  }
}

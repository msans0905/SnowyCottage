import { MAP, WATER, groundAt, zoneIndexAt, type Pit } from '../../../maps/level.ts';
import { COOL_STONE, MARBLE, OAK, PALM, SAND, SEA_GREEN, WARM_STONE, WOOD, stone } from '../../tools/materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick, smooth, type Shade } from '../../tools/surface.ts';

// The ground of Cuba, one kind for each zone. Called from terrain.ts for every pixel.

export const ABYSS = 0x1c1636;
const EARTH = [0x4a2f38, 0x64403e, 0x7f5646, 0x9a7050, 0xb58c62], CORAL = [0x9a7a68, 0xb4937a, 0xccae90, 0xe0c8a6, 0xf0deba];
const TILE = [0xa8b8b8, 0xc0d0cc, 0xd8e4da, 0xecf2e6, 0xfcfcf2], MOSAIC = [0x2f86a8, 0x44a4bc, 0x60c0cc, 0x84d8da, 0xb0ece6], TERRA = [0xa05a40, 0xb86c4a, 0xcc8258, 0xdc9a6c, 0xecb488];

/** The bottom of the sea is one long slope, however the map steps down. */
export const cubaSea = (x: number) => x > MAP.goal + 4;
export const cubaTop = (x: number, top: number, soft: number) => (cubaSea(x) ? lerp(top, soft, smooth((x - MAP.goal - 4) / 60)) : top);
/** What is behind the water: the far side of the pool in small tiles, or open sea. */
export function cubaDepths(x: number, y: number) {
  const pool = WATER.find((o) => x >= o.x && x < o.x + o.w);
  if (!pool || y < pool.y) return -1;
  const d = y - pool.y;
  if (cubaSea(x)) return pick(SEA_GREEN, 0.3 + d / 120 + (noise(x / 9, y / 2, 330) - 0.5) * 0.22);
  return d < 6 ? (Math.floor(x / 6) & 1 ? SEA_GREEN[3] : TILE[4]) : x % 7 === 0 || d % 6 === 0 ? MOSAIC[2] : pick(MOSAIC, 0.86 - d / 150 + (hash(Math.floor(x / 7), Math.floor(d / 6), 331) - 0.5) * 0.3);
}
const inPool = (x: number) => x >= WATER[0].x && x < WATER[0].x + WATER[0].w;

/** Which zone's ground this is. Only where one kind of soil meets another is the border ragged. */
const soil = (x: number, y: number) => zoneIndexAt(x > 6300 ? x + (noise(x / 20, y / 4, 5) - 0.5) * 130 : x);

/** Rows of tiles lying flat: thinner further away. Returns the tile, and whether this is the line between two. */
function flat(x: number, d: number, wide: number): [column: number, row: number, joint: boolean] {
  let row = 0, y = -9;
  while (y + 3 + row <= d) { y += 3 + row; row++; }
  const u = x + (d - y) * 0.3 + row * 2, c = Math.floor(u / wide);
  return [c, row, d - y < 1 || u - c * wide < 1];
}

/** What the floor of a building or terrace rests on, going down into shade. */
const footing = (x: number, y: number, d: number, wall: Shade) => mix(wall(x, y), 0x2a2146, Math.round(clamp(0.18 + (d - 26) / 120) * 8) / 8);

const plinth = stone(WARM_STONE, 301, 11, 24), quay = stone(CORAL, 302, 9, 17), roots = stone(COOL_STONE, 303, 12, 15);

export function cubaGround(x: number, y: number, top: number) {
  const d = y - top, z = soil(x, y);
  if (z < 4) {
    if (d < -8) return -1;
    if (z === 3 && inPool(x)) {
      // under water: small bright tiles, and dark ones for the edge of each step
      if (d < 16) return x % 5 === 0 || (d + 9) % 4 === 0 ? MOSAIC[2] : pick(MOSAIC, 0.6 + (hash(Math.floor(x / 5), Math.floor((d + 9) / 4), 304) - 0.5) * 0.5);
      return x % 10 === 0 || y % 8 === 0 ? MOSAIC[0] : mix(pick(MOSAIC, 0.35 + (hash(Math.floor(x / 10), Math.floor(y / 8), 305) - 0.5) * 0.4), 0x203a70, Math.round(clamp((d - 16) / 110) * 7) / 7);
    }
    if (d < 18) {
      if (z === 1) {
        // polished boards
        const row = Math.floor((d + 9) / 5), seam = (x + row * 37) % 74 === 0;
        return (d + 9) % 5 === 0 || seam ? WOOD[1] : pick(OAK, 0.42 + (hash(Math.floor((x + row * 37) / 74), row, 306) - 0.5) * 0.35 + (noise(x / 14, y, 307) - 0.5) * 0.4);
      }
      const [c, row, joint] = flat(x, d, z === 0 ? 26 : z === 2 ? 20 : 17), odd = (c + row) & 1, v = (hash(c, row, 308) - 0.5) * 0.24 + (noise(x / 6, y / 2, 309) - 0.5) * 0.22;
      if (z === 0) return joint ? MARBLE[1] : odd ? pick(TERRA, 0.5 + v) : pick(MARBLE, 0.8 + v);
      if (z === 2) return joint ? CORAL[0] : pick(TERRA, 0.55 + v * 1.6);
      return joint ? TILE[0] : pick(TILE, 0.7 + v);
    }
    if (d < 23) return z < 2 ? [0xf5d48a, 0xe0b45a, 0xcd8a2c, 0x9a6a30, 0x5b3a2c][Math.floor(d - 18)] : z === 2 ? CORAL[4 - Math.floor(d - 18)] : Math.floor(x / 6) & 1 ? SEA_GREEN[3] : TILE[4];
    return footing(x, y, d, z < 2 ? plinth : quay);
  }
  if (z === 4) {
    // grass with blades standing up at the back, then earth full of stones and roots
    const blade = hash(x, 1, 310) * 5 + noise(x / 7, 0, 311) * 6;
    if (d < -5 - blade) return -1;
    const edge = 9 + noise(x / 6, 0, 312) * 9 + hash(x, 2, 313) * 3;
    if (d < edge) return pick(PALM, 0.22 + (d + 6) / 46 + (fbm(x / 9, y / 3, 314) - 0.5) * 0.8 + (hash(x, y >> 1, 315) - 0.5) * 0.2);
    if (d < edge + 2) return EARTH[0];
    const vein = Math.abs(fbm(x / 26, d / 12, 316) - 0.5) < 0.018, rock = fbm(x / 15, d / 12, 317) > 0.66;
    return mix(vein ? EARTH[4] : rock ? roots(x, y) : pick(EARTH, 0.72 - d / 210 + (fbm(x / 12, d / 7, 318) - 0.5) * 0.7), 0x2a1c3c, Math.round(clamp((d - 34) / 110) * 7) / 7);
  }
  // sand: ripples lying flat, footprints of shade, then damp and dark lower down
  const back = -7 - noise(x / 17, 0, 2) * 4;
  if (d < back) return -1;
  const wet = cubaSea(x) ? 0.16 : smooth((x - MAP.goal + 60) / 60) * 0.16, wave = noise(x / 22, (d + noise(x / 30, 0, 319) * 7) / 2.2, 320);
  const deep = clamp((d - 24) / 120), grain = (hash(x, y, 321) - 0.5) * 0.12;
  const c = pick(SAND, 0.1 + wet + (wave - 0.5) * 0.4 + grain + smooth((d - 14) / 26) * 0.16 + deep * 0.62 + (fbm(x / 30, d / 9, 322) - 0.5) * 0.3);
  return hash(x >> 1, y >> 1, 323) > 0.997 && d > 0 ? 0xffffff : d > 40 ? mix(c, 0x5a3c50, Math.round(deep * 5) / 9) : c;
}

/** The far wall of a hole: coral above clear water, or a jungle ravine going down into the dark. */
export function cubaPit(x: number, y: number, h: Pit) {
  const rim = Math.max(groundAt(h.x - 1), groundAt(h.x + h.w)), d = y - rim, jungle = zoneIndexAt(h.x) === 4;
  if (d < -7 - noise(x / 13, 0, 2) * 5) return -1;
  if (d < -2 + noise(x / 4, 0, 71) * 3) return jungle ? pick(PALM, 0.4 + noise(x / 4, y / 3, 72) * 0.5) : pick(CORAL, 0.9);
  const wall = (jungle ? roots : quay)(x, y), side = Math.min(x - h.x, h.x + h.w - 1 - x), n = (noise(x / 5, y / 4, 74) - 0.5) * 0.14;
  if (h.wet === undefined) {
    const moss = jungle && fbm(x / 8, y / 10, 75) > 0.56 && d < 60;
    return mix(moss ? pick(PALM, 0.7 + n) : wall, ABYSS, Math.round(clamp(0.2 + d / 70 + (side < 5 ? 0.15 : 0) + n) * 7) / 7);
  }
  if (d < h.wet) return mix(wall, 0x2a2146, 0.3 + n);
  // under water, coral heads and weed fading into blue
  const reef = fbm(x / 14, 3, 76) * 60, down = d - h.wet, floor = 62 - reef;
  const c = down > floor ? pick([0xf08a8a, 0xd8648c, 0x9a5aa8, 0x5f4a94], noise(x / 4, y / 4, 77) + (down - floor) / 60) : pick(SEA_GREEN, 0.38 + down / 120 + n);
  return mix(c, 0x1f4a80, Math.round(clamp(down / 95) * 7) / 8);
}

/** The stone each zone builds its steps and edges with. */
export function cubaWall(x: number, seed: number): Shade {
  const z = zoneIndexAt(x), rock = stone([MARBLE, OAK, CORAL, inPool(x - 1) || inPool(x + 1) ? MOSAIC : TILE, COOL_STONE, CORAL, CORAL][z], seed, 7, 9);
  return z === 4 ? (i, j) => (fbm(i / 6, j / 5, seed) > 0.55 ? pick(PALM, 0.55 + noise(i / 3, j / 3, seed) * 0.4) : rock(i, j)) : rock;
}

/** What grows over an edge: grass in the jungle, a drift of sand on the beach, nothing indoors. */
export function tuft(s: Surface, x0: number, x1: number, y: number, at: number, seed: number) {
  const z = zoneIndexAt(at);
  if (z < 4) return;
  for (let x = Math.round(x0); x < x1; x++) {
    const e = clamp(Math.min(x - x0, x1 - x) / 6), up = z === 4 ? 2 + hash(x, 0, seed) * 6 * e : 1 + 3 * e, drip = z === 4 ? noise(x / 2, 1, seed) * 7 * e : noise(x / 5, 1, seed) * 3;
    for (let j = -Math.round(up); j <= drip; j++) s.set(x, y + j, z === 4 ? pick(PALM, 0.3 + (j + up) / 22 + (hash(x, j, seed) - 0.5) * 0.3) : pick(SAND, 0.1 + (j + up) / 20));
  }
}

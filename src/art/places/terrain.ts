import { GROUND, LEVEL_WIDTH, MAP, PITS, groundAt, pitAt, segmentAt, ZONES, type Pit } from '../../maps/level.ts';
import { ABYSS, cubaDepths, cubaGround, cubaPit, cubaSea, cubaTop, cubaWall, tuft } from './cuba/ground.ts';
import { COOL_STONE, SNOW, WARM_STONE, icicles, snowCap, stone } from '../tools/materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick, smooth } from '../tools/surface.ts';

export const CHUNK = 480;
/** World y of the top row of every ground chunk. */
export const GROUND_TOP = 30;
const DEPTH = 370;
const [FALLS, FALLS_END] = [ZONES.find((z) => z.id === 'falls')!.x, ZONES.find((z) => z.id === 'hill')!.x];

const PATHS = [
  [0xb98d66, 0xcfa477, 0xe0b98a, 0xeccb9f],  // sandy lane
  [0x8e8590, 0xa79c9b, 0xbfb1a6, 0xd3c5b3],  // cobbles
  [0x846d66, 0x9c8375, 0xb49a86, 0xcab29b],  // trodden snow and earth
  [0x7d6660, 0x957b6c, 0xad927c, 0xc3a98f],  // forest floor
  [0x8aa4cf, 0xa3bee2, 0xbdd6f0, 0xd7eaf9],  // packed ice
  [0x9a8276, 0xb49a86, 0xcab195, 0xdec7a7],  // hill road
];
const COVER = [0.5, 0.56, 0.42, 0.38, 0.4, 0.53];
const ICE = [0xeefbff, 0xc6ebfa, 0x9ad3ef, 0x77b6e0, 0x5c98cd, 0x4a7db6];

/** Zone blend at x, wobbling with y so the borders are ragged, not ruled. */
function zoneMix(x: number, y: number) {
  const wx = x + (noise(x / 20, y / 4, 5) - 0.5) * 130;
  let i = 0;
  while (i + 1 < ZONES.length && ZONES[i + 1].x <= wx) i++;
  return i;
}

function groundPixel(x: number, y: number, top: number, soft: number, ice: boolean) {
  let d = y - top;
  if (ice) {
    if (d < 0) return -1;
    const glint = fbm((x + d * 2.4) / 23, d / 15, 8);
    if (d < 3) return ICE[0];
    if (glint > 0.63) return ICE[0];
    if (Math.abs(fbm(x / 19, d / 8, 31) - 0.5) < 0.014) return ICE[1];
    return pick(ICE, 0.2 + clamp(d / 75) * 0.6 + (glint - 0.5) * 0.7);
  }
  const back = -7 - noise(x / 13, 0, 2) * 5;
  if (d < back) return -1;
  if (d < 0) return pick(SNOW, 0.05 + (d - back) * 0.028 + noise(x / 11, y / 2, 3) * 0.3);

  // Deeper down, follow a smoothed surface so steps leave no seam in the bank
  d = lerp(d, Math.max(d * 0.5, y - soft), smooth((d - 6) / 26));

  // Snow broken by bare path, both stretched sideways to lie flat
  const n = fbm(x / 25, y / 3.4, 14), z = zoneMix(x, d);
  const bare = COVER[z] * smooth((d + 3) / 6) * (1 - smooth((d - 25) / 13));
  if (n < bare) {
    if (n > bare - 0.025) return mix(PATHS[z][0], SNOW[4], 0.3);
    const cobble = z === 1 || z === 5 ? (hash(Math.floor((x + (Math.floor(y / 4) & 1) * 4) / 8), Math.floor(y / 4), 3) - 0.5) * 0.55 : 0;
    const joint = (z === 1 || z === 5) && (y % 4 === 0 || (x + (Math.floor(y / 4) & 1) * 4) % 8 === 0);
    return joint ? PATHS[z][0] : pick(PATHS[z], 0.55 + (noise(x / 7, y / 1.6, 6) - 0.5) * 0.9 + cobble);
  }
  // Below the path the bank rolls away into blue shade
  const roll = fbm(x / 34, d / 13, 21);
  return pick(SNOW, 0.02 + (n < bare + 0.05 ? 0.22 : 0) + clamp((d - 30) / 95) * 0.78 + (roll - 0.48) * (0.35 + clamp(d / 60) * 0.5));
}

function softTop(x: number) {
  let sum = 0;
  for (let i = -8; i <= 8; i++) sum += groundAt(clamp(x + i * 8, 0, LEVEL_WIDTH));
  return sum / 17;
}

/** Distance from x to the nearest end of its ground segment. */
function shoreDistance(x: number) {
  const i = GROUND.indexOf(segmentAt(x));
  return Math.min(x - GROUND[i].x, (GROUND[i + 1]?.x ?? LEVEL_WIDTH) - x);
}

/** The far wall of a pit, sinking into the dark in steps. */
function pitPixel(x: number, y: number, h: Pit, ice: boolean) {
  if (MAP.tropical) return cubaPit(x, y, h);
  const d = y - Math.max(groundAt(h.x - 1), groundAt(h.x + h.w)), back = -7 - noise(x / 13, 0, 2) * 5;
  if (d < back) return -1;
  if (d < -3 + noise(x / 4, 0, 71) * 3) return pick(SNOW, 0.12 + (d - back) * 0.05);
  const wall = ice ? pick(ICE, 0.25 + fbm(x / 9, y / 16, 72) * 0.7) : stone(COOL_STONE, 73, 8, 13)(x, y);
  const side = Math.min(x - h.x, h.x + h.w - 1 - x), dark = 0.3 + d / 62 + (side < 5 ? 0.15 : 0) + (noise(x / 5, y / 4, 74) - 0.5) * 0.14;
  return mix(wall, ABYSS, Math.round(clamp(dark) * 7) / 7);
}

/** Broken stone or ice down each side of a pit, with snow over the lip. */
function pitEdges(s: Surface, x0: number, h: Pit, n: number) {
  if (h.x > x0 + CHUNK + 40 || h.x + h.w < x0 - 40) return;
  const ice = !!segmentAt(h.x).ice, rock = MAP.tropical ? cubaWall(h.x, n + 80) : stone(h.x > FALLS && h.x < FALLS_END ? COOL_STONE : WARM_STONE, n + 80, 7, 9);
  for (const d of [-1, 1]) {
    const edge = d < 0 ? h.x - 1 : h.x + h.w, top = groundAt(edge) - GROUND_TOP;
    for (let y = top; y < DEPTH; y++) {
      const w = 7 + (Math.floor(y / 7) & 1) * 4 + Math.round(hash(Math.floor(y / 7), n, 81) * 3);
      for (let k = 0; k < w; k++) {
        const x = edge + d * k, c = ice ? pick(ICE, 0.1 + k / w * 0.4 + fbm((x) / 5, y / 9, 82) * 0.5) : rock(x, y);
        s.set(x - x0, y, k === 0 ? 0x2a2140 : mix(c, ABYSS, Math.round(clamp((y - top) / 95) * 6) / 6));
      }
    }
    const l = (d < 0 ? edge - 17 : edge - 3) - x0, r = (d < 0 ? edge + 4 : edge + 18) - x0;
    icicles(s, d < 0 ? r - 5 : l, d < 0 ? r : l + 5, () => top + 3, 10, n + 83);
    snowCap(s, l, r, top + 2, 5, n + 84);
    if (MAP.tropical) tuft(s, l, r, top + 2, h.x, n + 84);
  }
}

function paintChunk(x0: number) {
  const s = new Surface(CHUNK, DEPTH);
  for (let x = 0; x < CHUNK; x++) {
    const seg = segmentAt(x0 + x), soft = softTop(x0 + x);
    const shore = seg.ice ? shoreDistance(x0 + x) : 0;
    const hole = pitAt(x0 + x);
    if (MAP.tropical) for (let y = 120; y < DEPTH; y++) { const c = cubaDepths(x0 + x, y + GROUND_TOP); if (c >= 0) s.set(x, y, c); }
    for (let y = Math.max(0, seg.y - GROUND_TOP - 14); y < DEPTH; y++) {
      if (hole) { const c = pitPixel(x0 + x, y + GROUND_TOP, hole, !!seg.ice); if (c >= 0) s.set(x, y, c); continue; }
      if (MAP.tropical) { const c = cubaGround(x0 + x, y + GROUND_TOP, cubaTop(x0 + x, seg.y, soft)); if (c >= 0) s.set(x, y, c); continue; }
      const c = groundPixel(x0 + x, y + GROUND_TOP, seg.y, soft, !!seg.ice && shore > 5 + Math.max(0, y + GROUND_TOP - seg.y) * 0.95 + noise(y / 3, x0 / CHUNK, 44) * 7);
      if (c >= 0) s.set(x, y, c);
    }
  }
  // Stone edging wherever the ground steps up or down
  for (let i = 1; i < GROUND.length; i++) {
    const a = GROUND[i - 1].y, b = GROUND[i].y, up = b < a, edge = GROUND[i].x - x0;
    if (edge < -30 || edge > CHUNK + 30 || pitAt(GROUND[i].x) || (MAP.tropical && cubaSea(GROUND[i].x))) continue;
    const hi = Math.min(a, b) - GROUND_TOP, lo = Math.max(a, b) - GROUND_TOP;
    const wall = MAP.tropical ? cubaWall(GROUND[i].x, i) : stone(GROUND[i].x > FALLS && GROUND[i].x < FALLS_END ? COOL_STONE : WARM_STONE, i, 7, 9);
    for (let y = hi; y < lo + 5; y++) {
      const w = 13 + (Math.floor(y / 7) & 1) * 4;
      for (let k = 0; k < w; k++) {
        const x = up ? edge + k : edge - 1 - k;
        const c = wall(x + x0, y);
        s.set(x, y, up ? mix(c, 0x272a4c, k > w - 2 ? 0.4 : 0.05) : mix(c, 0x272a4c, 0.28 + (k > w - 2 ? 0.2 : 0)));
      }
    }
    const l = up ? edge - 3 : edge - 22, r = up ? edge + 22 : edge + 3;
    snowCap(s, l, r, hi + 3, 6, i);
    icicles(s, up ? l + 1 : r - 7, up ? l + 7 : r - 1, () => hi + 4, 9, i);
    snowCap(s, up ? edge - 24 : edge - 4, up ? edge + 5 : edge + 26, lo + 3, 7, i + 40);
    if (MAP.tropical) tuft(s, l, r, hi + 3, GROUND[i].x, i);
  }
  PITS.forEach((h, n) => pitEdges(s, x0, h, n));
  return s.toCanvas();
}

export const paintGround = () => Array.from({ length: Math.ceil(LEVEL_WIDTH / CHUNK) }, (_, i) => paintChunk(i * CHUNK));

/** Ground height averaged over a stretch, for steady backdrops and camera. */
export function gentleGround(x: number) {
  let sum = 0;
  for (let i = -6; i <= 6; i++) sum += groundAt(clamp(x + i * 45, 0, LEVEL_WIDTH));
  return sum / 13;
}

// ---- Backdrops ----------------------------------------------------------

/** A long strip with a skyline function. Returns the canvas and its base row. */
function strip(w: number, h: number, sky: (x: number) => number, shade: (x: number, y: number, top: number) => number) {
  const s = new Surface(w, h);
  for (let x = 0; x < w; x++) {
    const top = Math.round(h - 40 - sky(x));
    for (let y = Math.max(0, top); y < h; y++) s.set(x, y, shade(x, y, top));
  }
  return s;
}

/** Peaks grow from low hills at the village to tall mountains at the falls. f is the parallax factor. */
export function mountains(f: number, margin: number) {
  const w = LEVEL_WIDTH * f + margin * 2;
  const tall = (x: number) => { const t = (x - margin) / (LEVEL_WIDTH * f); return lerp(0.42, 1, smooth(t / 0.62)) * lerp(1, 0.72, smooth((t - 0.75) / 0.25)); };
  const peak = (x: number) => {
    let h = 0;
    for (const [span, amp, seed] of [[120, 100, 1], [58, 52, 2], [21, 14, 3]]) {
      const i = Math.floor(x / span), u = x / span - i;
      const a = hash(i, 0, seed), b = hash(i + 1, 0, seed);
      h += (u < 0.5 ? lerp(a, 0.1, u * 2) : lerp(0.1, b, u * 2 - 1)) * amp;
    }
    return 14 + h * tall(x) + noise(x / 3, 0, 6) * 4;
  };
  return strip(w, 230, peak, (x, y, top) => {
    const d = y - top, fx = x - d * 0.32 + (noise(x / 7, y / 9, 9) - 0.5) * 14, slope = peak(fx + 4) - peak(fx - 4);
    const lit = slope > 0 ? 0 : 1;
    const snowLine = 16 + noise(x / 5, 0, 8) * 34 * tall(x) + fbm(x / 8, y / 11, 4) * 26;
    if (d < snowLine) return lit ? pick([0xb7cdf0, 0xa3bce6, 0x91abdb], fbm(x / 8, y / 8, 2)) : pick([0xffffff, 0xf1f6ff, 0xdde8fb], fbm(x / 8, y / 8, 2));
    const c = lit ? [0x6e86ba, 0x7a93c5] : [0x8fa6d2, 0x9db3dc];
    return mix(pick(c, fbm(x / 6, y / 9, 5)), 0xc6d9f3, clamp((y - 130) / 70));
  }).toCanvas();
}

/** Rolling hills with tiny firs, and rooftops where people live. */
export function hills(f: number, margin: number) {
  const w = LEVEL_WIDTH * f + margin * 2;
  const roll = (x: number) => 20 + fbm(x / 88, 0, 12) * 52;
  const s = strip(w, 170, roll, (x, y, top) => pick([SNOW[0], SNOW[1], SNOW[2], SNOW[3], SNOW[3]], (y - top) / 60 + fbm(x / 26, y / 6, 13) * 0.6 - 0.14));
  const at = (x: number) => Math.round(170 - 40 - roll(x));
  for (let k = 0; k < w / 3.4; k++) {
    const x = Math.round(hash(k, 0, 15) * w), zone = ((x - margin) / f);
    const wood = zone > 3900 && zone < 5900 ? 1 : 0.4;
    if (fbm(x / 60, 0, 16) + hash(k, 1, 15) * 0.4 > 0.45 + wood * 0.45) continue;
    const down = Math.floor(hash(k, 2, 15) * 20), h = 9 + Math.floor(hash(k, 3, 15) * 11 * (0.6 + wood * 0.7)), base = at(x) + down + 2;
    for (let j = 0; j < h; j++) {
      const half = Math.floor((j / h) * h * 0.3 + ((j % 4) - 1.5) * 0.5);
      for (let i = -half; i <= half; i++) s.set(x + i, base - h + j, j % 4 < 2 && i <= 0 ? 0xdce7fb : i < half * 0.3 ? 0x54789c : 0x40618a);
    }
  }
  for (let k = 0; k < 64; k++) {
    const x = Math.round(margin + hash(k, 5, 17) * LEVEL_WIDTH * f), zone = (x - margin) / f;
    if (zone > 3900 && zone < 6900) continue;
    const bw = 13 + Math.floor(hash(k, 6, 17) * 8), base = at(x) + 8 + Math.floor(hash(k, 7, 17) * 16);
    s.rect(x, base - 8, bw, 9, 0xa99b9c); s.rect(x + bw * 0.6, base - 8, bw * 0.4, 9, 0x7f7f9c);
    s.rect(x + 3, base - 5, 3, 3, 0xffd98a); s.rect(x + bw - 5, base - 5, 2, 3, 0xffd98a);
    for (let j = 0; j < 8; j++) s.rect(x - 2 + j * 0.7, base - 16 + 8 - j + 0, bw + 4 - j * 1.4, 1, j < 1 ? SNOW[4] : j > 5 ? SNOW[0] : SNOW[1]);
    s.rect(x + bw - 6, base - 20, 3, 5, 0x857f86); s.rect(x + bw - 7, base - 21, 5, 1, SNOW[0]);
  }
  return s.toCanvas();
}

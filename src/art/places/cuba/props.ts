import { JETTY } from '../../../maps/cuba.ts';
import { MAPS, groundAt, type PropKind } from '../../../maps/level.ts';
import type { Sprite } from '../buildings.ts';
import { drawText } from '../../tools/font.ts';
import { CLAY, MARBLE, OAK, OUTLINE, PALM, SEA_GREEN, THATCH, WOOD, planks, puff, stone, type Circle } from '../../tools/materials.ts';
import { Surface, clamp, fbm, hash, mix, noise, pick } from '../../tools/surface.ts';
import { PASTELS } from './backdrop.ts';

// Everything that stands about in Cuba, except what racers can stand on.

const IRON = 0x33304a, BRASS = [0xfff0b0, 0xf0c860, 0xd09a3c, 0x96682c], BAMBOO = [0xf0dc94, 0xd8b868, 0xb48e48, 0x86643a], TRUNK = [0xc8a488, 0xa8846c, 0x846456, 0x5e4644];
const FLAME = [0xfff6c0, 0xffd860, 0xf8a040, 0xe86c30];
type Lights = Sprite['lights'];
const done = (s: Surface, base: number, glow?: Surface, lights: Lights = []): Sprite => ({ img: s.toCanvas(), glow: glow?.toCanvas(), ox: s.w >> 1, oy: base, lights });
/** Writes on a finished sprite, by day and after dark. */
const label = (o: Sprite, text: string, x: number, y: number, colour = '#fff3c4', scale = 1) => { for (const c of [o.img, o.glow]) if (c) drawText(c.getContext('2d')!, text, x, y, scale, colour); return o; };
/** Bottles in a row, some of them lit from behind. */
export function bottles(s: Surface, glow: Surface | null, x: number, y: number, n: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const h = 7 + Math.floor(hash(i, y, seed) * 4), c = [0xd8883c, 0x5cb878, 0xf0dca0, 0xb8443c, 0x64b4cc, 0x8c4a2c][Math.floor(hash(i, y, seed + 1) * 6)];
    for (const g of [s, glow]) if (g) { g.rect(x + i * 5, y - h, 3, h, c); g.rect(x + i * 5 + 1, y - h - 3, 1, 3, c); g.rect(x + i * 5, y - h, 1, h, mix(c, 0xffffff, 0.45)); g.rect(x + i * 5, y - 4, 3, 2, 0xf6ead0); }
  }
}

/** One long leaf of a palm, from x, y. */
function frond(s: Surface, x: number, y: number, a: number, long: number, seed: number) {
  for (let u = 0; u <= 1; u += 0.6 / long) {
    const px = x + Math.cos(a) * long * u, py = y + Math.sin(a) * long * u + u * u * long * 0.62, n = Math.round((1 - Math.abs(u * 2 - 0.9)) * long * 0.24 + 1);
    for (let j = 0; j <= n; j++) for (const d of [-1, 1]) if ((Math.round(u * long) + (d > 0 ? 1 : 0)) % 3) {
      const back = -Math.sign(Math.cos(a) || 1) * j * 0.35;
      s.set(px + back + (Math.abs(Math.cos(a)) < 0.4 ? d * j : 0), py + (d > 0 ? j : -j * 0.35), pick(PALM, 0.12 + (d > 0 ? 0.3 : 0) + (j / n) * 0.3 + (y + 14 < py ? 0.12 : 0) + (hash(Math.round(px), j, seed) - 0.5) * 0.25));
    }
    s.set(px, py, PALM[1]);
  }
}

export function palm(h: number, lean: number, seed: number): Sprite {
  const s = new Surface(130 + Math.abs(lean), h + 40), base = h + 34, cx = s.w / 2 - lean / 2, top = base - h, tx = cx + lean;
  for (let y = base; y >= top; y--) {
    const u = (base - y) / h, x = Math.round(cx + lean * u ** 1.7), w = u < 0.06 ? 9 : 7 - Math.round(u * 3);
    for (let i = 0; i < w; i++) s.set(x - (w >> 1) + i, y, y % 6 === 0 ? TRUNK[3] : pick(TRUNK, (i / w) * 0.8 + (y % 6 === 5 ? -0.2 : 0.05) + (hash(i, y, seed) - 0.5) * 0.2));
  }
  for (const [a, l] of [[-2.75, 46], [-0.4, 46], [-2.2, 44], [-0.95, 44], [-1.75, 34], [-1.3, 36], [3.05, 38], [0.1, 38]]) frond(s, tx, top, a + (hash(l, seed, 3) - 0.5) * 0.2, l + hash(l, seed, 4) * 6, seed);
  for (const [x, y] of [[-4, 3], [2, 4], [-1, 6]]) { s.rect(tx + x, top + y, 5, 5, 0x7a5238); s.rect(tx + x, top + y, 3, 2, 0xa87c50); s.rect(tx + x + 1, top + y + 5, 3, 1, 0x4e3430); }
  return { ...done(s, base), ox: Math.round(cx) };
}

export function jungleTree(h: number, seed: number): Sprite {
  const s = new Surface(190, h + 30), base = h + 24, cx = 95, c: Circle[] = [];
  for (let y = 40; y < base; y++) {
    const low = clamp((y - base + 46) / 46), w = 9 + low ** 2.2 * 17 + noise(y / 8, 0, seed) * 2;
    for (let x = Math.round(-w); x <= w; x++) {
      const fold = Math.abs(noise((x + 60) / 4, y / 40, seed) - 0.5);
      if (low > 0.5 && fold < 0.05 && Math.abs(x) > 10) continue;
      s.set(cx + x, y, fbm(x / 6, y / 9, seed + 1) > 0.6 ? pick(PALM, 0.6 + x / w * 0.25) : pick([0xb0907c, 0x8c6c60, 0x6a4e50, 0x4a3644], 0.42 + (x / w) * 0.35 - fold * 0.7 + (hash(x, y, seed) - 0.5) * 0.15));
    }
  }
  for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.28, r = 0.55 + hash(i, 0, seed) * 0.5; c.push([cx + Math.cos(a) * 66 * r, 46 + Math.sin(a) * 25 * r, 15 + hash(i, 1, seed) * 10]); }
  puff(s, c, PALM, seed, 0.7);
  for (let i = 0; i < 11; i++) {
    // creepers hanging from the crown
    const x = 22 + i * 15 + hash(i, 2, seed) * 8, y0 = 58 + hash(i, 3, seed) * 12, long = 20 + hash(i, 4, seed) * 62;
    if (Math.abs(x - cx) > 12) for (let j = 0; j < long; j++) { const px = x + Math.sin(j / 9 + i) * 1.6; s.set(px, y0 + j, PALM[3]); if (j % 5 === 0) s.rect(px - 1 + (j % 2) * 2, y0 + j, 2, 2, PALM[1 + (i & 1)]); }
  }
  return done(s, base);
}

function banana(seed: number): Sprite {
  const s = new Surface(86, 92), base = 88, cx = 43;
  s.rect(cx - 3, base - 46, 7, 46, (x, y) => pick([0xc8d088, 0x98a860, 0x6c8048, 0x4a5c3c], (x - cx + 3) / 8 + (hash(x, y >> 2, seed) - 0.5) * 0.3));
  for (const [a, l] of [[-2.6, 40], [-0.5, 40], [-2.05, 42], [-1.05, 42], [-1.55, 38]]) for (let u = 0; u <= 1; u += 0.012) {
    const x = cx + Math.cos(a) * l * u, y = base - 44 + Math.sin(a) * l * u + u * u * 26, n = Math.round(Math.sin(Math.min(1, u * 1.12) * 3.14) * 7);
    for (let j = -n; j <= n; j++) if ((Math.round(u * 40) % 9) || Math.abs(j) < n - 2) s.set(x + j * 0.45, y + j * 0.8, j === 0 ? PALM[0] : pick(PALM, 0.2 + (j + n) / (n * 2 + 1) * 0.42 + (Math.round(u * 40) & 1) * 0.08));
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j >> 1); i++) { s.rect(cx + 5 + i * 3, base - 42 + j * 4, 2, 4, j < 2 ? 0xf4d85c : 0xd0b844); s.set(cx + 5 + i * 3, base - 39 + j * 4, 0x9c8430); }
  return done(s, base);
}

function fern(seed: number): Sprite {
  const s = new Surface(60, 34), base = 30;
  for (let k = 0; k < 9; k++) { const a = -2.8 + k * 0.31, l = 22 + hash(k, 0, seed) * 6; for (let u = 0; u <= 1; u += 0.04) { const x = 30 + Math.cos(a) * l * u, y = base + Math.sin(a) * l * u + u * u * 12, n = Math.round((1 - u) * 3); for (let j = -n; j <= n; j++) s.set(x, y + j, pick(PALM, 0.15 + (j + n) / (n * 2 + 2) * 0.5 + (k & 1) * 0.12)); } }
  return done(s, base);
}

/** A round bush full of red and pink flowers. */
function hibiscus(seed: number): Sprite {
  const s = new Surface(58, 42), base = 38, pink = seed & 1 ? [0xffb0cc, 0xf0709c, 0xb84478] : [0xff9a7c, 0xe84c48, 0xa82c44];
  puff(s, [[18, 26, 11], [40, 27, 11], [29, 19, 12], [29, 29, 11]], PALM, seed, 0.5);
  for (let i = 0; i < 10; i++) { const x = 10 + hash(i, 0, seed) * 38, y = 12 + hash(i, 1, seed) * 21; if (!s.filled(x, y)) continue; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]]) s.rect(x + a, y + b, 1, 1, a + b < 0 ? pink[0] : a + b > 0 ? pink[2] : pink[1]); s.set(x, y, 0xffe07a); }
  return done(s, base);
}

function pottedPalm(seed: number): Sprite {
  const s = new Surface(66, 78), base = 74, blue = seed & 1;
  for (const [a, l] of [[-2.7, 27], [-0.45, 27], [-2.2, 30], [-0.95, 30], [-1.8, 26], [-1.35, 27]]) frond(s, 33, base - 30, a, l, seed);
  s.rect(31, base - 32, 4, 14, TRUNK[2]);
  for (let y = 0; y < 20; y++) { const n = 9 - (y >> 2) + (y < 4 ? 2 : 0); for (let x = -n; x <= n; x++) s.set(33 + x, base - 19 + y, y === 10 || y === 12 ? 0xffffff : y < 4 ? pick(MARBLE, 0.9 - (x + n) / 30) : pick(blue ? [0x78c0dc, 0x4a90c0, 0x2f6a9c, 0x264c7c] : CLAY.slice().reverse(), (x + n) / (n * 2 + 1) * 0.9)); }
  return done(s, base);
}

function column(x: number): Sprite {
  const h = groundAt(x) + 64, s = new Surface(34, h + 6), base = h;
  s.rect(9, 12, 16, h - 24, (i, j) => pick(MARBLE, 0.95 - (i - 9) / 19 + ((i - 9) % 4 === 0 ? -0.18 : 0) + (noise(i / 3, j / 9, 31) - 0.5) * 0.15));
  for (const [y, w, d] of [[0, 32, 4], [4, 26, 4], [8, 20, 4], [h - 14, 20, 4], [h - 10, 26, 5], [h - 5, 32, 6]]) { s.rect(17 - w / 2, y, w, d, (i) => pick(MARBLE, 0.95 - (i - 17 + w / 2) / w * 0.75)); s.rect(17 - w / 2, y + d - 1, w, 1, MARBLE[0]); }
  s.rect(12, 9, 3, 3, BRASS[1]); s.rect(19, 9, 3, 3, BRASS[2]);
  return done(s, base);
}

function sofa(x: number): Sprite {
  const s = new Surface(66, 36), base = 32, [a, b, c] = x % 20 ? [0xf08c74, 0xd8604c, 0xa83c44] : [0x64c0b4, 0x3c9890, 0x286c70];
  s.rect(7, base - 24, 52, 18, (i, j) => (j < base - 22 ? a : (i - 7) % 18 === 0 ? c : mix(b, c, (j - base + 24) / 40)));
  s.rect(9, base - 13, 48, 6, (i, j) => (j === base - 13 ? a : (i - 9) % 24 === 0 ? c : b));
  for (const i of [4, 55]) { s.rect(i, base - 18, 7, 15, b); s.rect(i, base - 18, 7, 2, a); s.rect(i + 5, base - 16, 2, 13, c); }
  s.rect(7, base - 7, 52, 3, c); for (const i of [8, 55]) s.rect(i, base - 4, 3, 4, BRASS[2]);
  for (const [i, k] of [[14, 0xffe08f], [44, 0xffffff]]) { s.rect(i, base - 20, 9, 8, k); s.rect(i, base - 14, 9, 2, mix(k, c, 0.3)); }
  return done(s, base);
}

/** Behind the desk: pigeonholes for the keys, and the name of the place. */
function reception(): Sprite {
  const s = new Surface(124, 100), g = new Surface(124, 100), base = 96;
  s.rect(8, 30, 108, base - 30, planks(WOOD, 32, 9)); s.rect(5, 26, 114, 5, OAK[3]); s.rect(5, 26, 114, 1, OAK[4]); s.rect(5, 30, 114, 1, WOOD[0]);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
    const x = 15 + i * 11, y = 35 + r * 10; s.rect(x, y, 8, 8, 0x3a2038); s.rect(x, y + 7, 8, 1, OAK[2]);
    if (hash(i, r, 33) > 0.35) { s.rect(x + 3, y + 1, 1, 3, BRASS[0]); s.rect(x + 2, y + 4, 3, 3, BRASS[1]); } else s.rect(x + 1, y + 2, 5, 5, 0xf6ead0);
  }
  s.rect(22, 6, 80, 16, 0x1f5458); s.rect(22, 6, 80, 1, BRASS[1]); s.rect(22, 21, 80, 1, BRASS[2]); s.rect(22, 6, 1, 16, BRASS[1]); s.rect(101, 6, 1, 16, BRASS[2]); g.rect(23, 7, 78, 14, 0x2c6c6c);
  for (const x of [30, 93]) s.rect(x, 0, 1, 6, BRASS[2]);
  return label(done(s, base, g, [{ x: 0, y: -82, r: 56 }]), 'Reception', 62, 11);
}

/** What time it is here, there and at home. High on the wall over the desk. */
function clocks(): Sprite {
  const s = new Surface(100, 156), base = 152;
  [[18, 3, 0], [50, 8, 2], [82, 11, 5]].forEach(([x, hour, min]) => {
    for (let j = -11; j <= 11; j++) for (let i = -11; i <= 11; i++) { const d = Math.hypot(i, j); if (d < 11.4) s.set(x + i, 14 + j, d > 9 ? BRASS[i + j < -3 ? 0 : i + j > 6 ? 3 : 1] : 0xfaf2e2); }
    for (let k = 0; k < 12; k++) s.set(x + Math.sin(k * 0.5236) * 7.6, 14 - Math.cos(k * 0.5236) * 7.6, IRON);
    const a = hour * 0.5236, b = min * 1.047; s.line(x, 14, x + Math.sin(a) * 4, 14 - Math.cos(a) * 4, IRON, 2); s.line(x, 14, x + Math.sin(b) * 6, 14 - Math.cos(b) * 6, IRON);
  });
  return done(s, base);
}

/** A framed picture: an old car on the seafront. */
function havana(seed: number): Sprite {
  const s = new Surface(64, 118), base = 114, x0 = 6, y0 = 4, [a, b] = PASTELS[seed % 3];
  s.rect(x0, y0, 52, 38, (x, y) => BRASS[x < x0 + 2 || y < y0 + 2 ? 0 : x > x0 + 49 || y > y0 + 35 ? 3 : 2]);
  s.rect(x0 + 4, y0 + 4, 44, 30, (x, y) => { const v = y - y0 - 4; return v < 14 ? pick([0xffe0a0, 0xffb890, 0xf08c98], v / 14 + (noise(x / 5, v, seed) - 0.5) * 0.3) : v < 20 ? pick(SEA_GREEN, 0.35 + (hash(x >> 1, v, seed) - 0.5) * 0.4) : 0xd8b8a0; });
  for (let k = 0; k < 4; k++) { const [c, d] = PASTELS[(k + seed) % 6], h = 8 + (k * 5) % 7; s.rect(x0 + 24 + k * 6, y0 + 24 - h, 6, h, c); s.rect(x0 + 28 + k * 6, y0 + 24 - h, 2, h, d); s.rect(x0 + 25 + k * 6, y0 + 27 - h, 2, 2, 0x5a4a78); }
  s.rect(x0 + 9, y0 + 27, 24, 4, a); s.rect(x0 + 14, y0 + 23, 12, 4, b); s.rect(x0 + 16, y0 + 24, 8, 2, 0xd8f4ff); for (const x of [12, 26]) { s.rect(x0 + x, y0 + 30, 4, 3, OUTLINE); s.set(x0 + x + 1, y0 + 31, 0xffffff); }
  return done(s, base);
}

/** The wall behind the bar, all bottles and mirrors. */
function bottleWall(): Sprite {
  const s = new Surface(150, 136), g = new Surface(150, 136), base = 132;
  s.rect(6, 22, 138, base - 22, planks(WOOD, 34, 8)); s.rect(3, 17, 144, 6, OAK[2]); s.rect(3, 17, 144, 2, OAK[4]);
  for (const x of [12, 58, 104]) {
    s.rect(x, 28, 36, 64, (i, j) => pick([0x54406c, 0x6c5484, 0x8c74a0], fbm((i + j) / 14, (i - j) / 20, 35))); g.rect(x, 28, 36, 64, (i, j) => mix(0xffb050, 0x6a3040, clamp(Math.hypot(i - x - 18, (j - 60) * 0.6) / 30)));
    s.rect(x - 2, 26, 40, 2, BRASS[1]);
    for (const y of [48, 70, 92]) { bottles(s, g, x + 1, y, 7, x + y); for (const t of [s, g]) t.rect(x - 1, y, 38, 2, OAK[3]); }
  }
  s.rect(38, 0, 74, 15, 0x5a2030); s.rect(38, 0, 74, 1, BRASS[1]); s.rect(38, 14, 74, 1, BRASS[2]); g.rect(39, 1, 72, 13, 0x7c2c3c);
  return label(done(s, base, g, [{ x: -44, y: -70, r: 46 }, { x: 0, y: -70, r: 46 }, { x: 46, y: -70, r: 46 }, { x: 0, y: -124, r: 44 }]), 'Lobby bar', 75, 4, '#ffd98a');
}

function piano(): Sprite {
  const s = new Surface(70, 60), base = 56;
  s.rect(6, 12, 50, 44, (x, y) => mix(planks(WOOD, 36, 12)(x, y), OUTLINE, x > 50 ? 0.45 : 0.2)); s.rect(4, 9, 54, 4, WOOD[3]); s.rect(4, 9, 54, 1, WOOD[4]);
  s.rect(4, 34, 58, 4, WOOD[2]); s.rect(6, 31, 54, 3, 0xfaf2e2); for (let x = 8; x < 58; x += 3) s.rect(x, 31, 1, 2, OUTLINE);
  s.rect(20, 18, 22, 12, 0xf6ead0); for (const y of [20, 23, 26]) s.rect(22, y, 18, 1, 0x8a7a94);
  for (const x of [6, 56]) s.rect(x, 38, 4, 18, WOOD[1]); s.rect(27, 50, 8, 2, BRASS[2]);
  s.rect(8, 2, 7, 7, 0x8fd8cc); s.rect(10, 5, 3, 1, 0xffffff); s.rect(48, 3, 3, 6, BRASS[1]); s.rect(48, 0, 3, 3, FLAME[1]);
  return done(s, base);
}

function congas(): Sprite {
  const s = new Surface(44, 44), base = 40;
  for (const [x, h, c] of [[12, 30, [0xe86c50, 0xc04440, 0x8a2c3c]], [31, 26, [0xf4c860, 0xd89c3c, 0xa06c30]]] as const) {
    for (let y = 0; y < h; y++) { const u = y / h, n = Math.round(6 + Math.sin(u * 2.4 + 0.3) * 3 - u * 2); for (let i = -n; i <= n; i++) s.set(x + i, base - h + y, y < 2 ? 0xfaf2e2 : y === 3 || y === h - 1 || y === 14 ? BRASS[2] : c[i < -n * 0.3 ? 0 : i < n * 0.45 ? 1 : 2]); }
    for (const i of [-5, 0, 5]) s.rect(x + i, base - h + 3, 1, 5, BRASS[0]);
  }
  return done(s, base);
}

function flame(s: Surface, g: Surface, x: number, y: number, k: number) {
  for (let j = 0; j < 9 * k; j++) { const n = Math.round(Math.sin(Math.min(1, j / (7 * k) + 0.25) * 3.1) * 3 * k); for (let i = -n; i <= n; i++) for (const t of [s, g]) t.set(x + i, y - j, FLAME[Math.min(3, Math.abs(i) >> 0 > n - 1 ? 3 : j > 6 * k ? 2 : Math.abs(i) > n / 2 ? 1 : 0)]); }
}

function torch(): Sprite {
  const s = new Surface(24, 84), g = new Surface(24, 84), base = 80;
  s.rect(10, 26, 4, base - 26, (x, y) => (y % 13 === 0 ? BAMBOO[3] : BAMBOO[Math.min(3, x - 10)]));
  for (let y = 0; y < 12; y++) { const n = 6 - (y >> 2); s.rect(12 - n, 16 + y, n * 2, 1, (x) => ((x + y) & 1 ? THATCH[1] : THATCH[3])); }
  s.rect(6, 15, 12, 2, THATCH[4]); flame(s, g, 12, 14, 1.3);
  return done(s, base, g, [{ x: 0, y: -70, r: 60 }]);
}

function firepit(): Sprite {
  const s = new Surface(60, 46), g = new Surface(60, 46), base = 42;
  for (const [x, k] of [[24, 1.2], [36, 1.1], [30, 1.9]]) flame(s, g, x, base - 13, k);
  s.rect(10, base - 13, 40, 14, stone(MARBLE, 37, 6, 9)); s.rect(8, base - 15, 44, 3, MARBLE[4]); s.rect(8, base - 13, 44, 1, MARBLE[0]);
  return done(s, base, g, [{ x: 0, y: -22, r: 66 }]);
}

/** A round-about bar under a thatched roof. The roof itself is a platform, so it is not drawn here. up is how high that is. */
function thatchBar(name: string, seed: number, up: number, colour: number): Sprite {
  const s = new Surface(136, 92), g = new Surface(136, 92), base = 88, cx = 68;
  s.rect(cx - 50, base - up + 8, 100, up - 30, (x, y) => mix(planks(WOOD, seed, 7)(x, y), 0x241c44, 0.4)); g.rect(cx - 50, base - up + 8, 100, up - 30, (x, y) => mix(0xffb050, 0x6a3040, clamp(Math.hypot(x - cx, (y - base + 44) * 1.3) / 56)));
  for (const y of [base - 48, base - 34]) { for (const x of [cx - 47, cx + 17]) { bottles(s, g, x, y, 6, seed + y); for (const t of [s, g]) t.rect(x - 1, y, 32, 2, OAK[3]); } }
  for (const x of [cx - 56, cx + 51]) s.rect(x, base - up + 6, 6, up - 6, (i, j) => (j % 12 === 0 ? BAMBOO[3] : BAMBOO[Math.min(3, (i - x) >> 1)]));
  // counter: split bamboo with a wooden top, stools in front
  s.rect(cx - 54, base - 24, 108, 24, (x, y) => ((x + 60) % 6 === 0 ? BAMBOO[3] : y % 15 === 5 ? BAMBOO[2] : BAMBOO[((x + 60) % 6) >> 1])); s.rect(cx - 58, base - 26, 116, 4, OAK[4]); s.rect(cx - 58, base - 23, 116, 1, OAK[1]);
  for (const x of [-34, -12, 12, 34]) { s.rect(cx + x - 6, base - 15, 12, 3, colour); s.rect(cx + x - 6, base - 13, 12, 1, mix(colour, OUTLINE, 0.4)); s.rect(cx + x - 5, base - 12, 2, 12, WOOD[1]); s.rect(cx + x + 3, base - 12, 2, 12, WOOD[0]); s.rect(cx + x - 4, base - 6, 8, 1, WOOD[2]); }
  // a coconut with a straw, a pineapple, a glass
  s.rect(cx - 44, base - 31, 7, 5, 0x7a5238); s.rect(cx - 43, base - 31, 5, 1, 0xfaf2e2); s.line(cx - 40, base - 32, cx - 37, base - 37, 0xf0709c);
  s.rect(cx + 40, base - 33, 5, 7, 0xf0b840); s.rect(cx + 41, base - 38, 3, 5, PALM[2]); s.rect(cx + 28, base - 31, 4, 5, 0x9cf0e4); s.set(cx + 31, base - 32, 0xf0709c);
  const o = done(s, base, g, [{ x: 0, y: -44, r: 74 }]);
  // the name hangs from the roof
  for (const c of [o.img, o.glow!]) { const t = c.getContext('2d')!, w = name.length * 6 + 8; t.fillStyle = '#4a2226'; t.fillRect(cx - w / 2, base - up + 10, w, 13); t.fillStyle = '#b07a4a'; t.fillRect(cx - w / 2, base - up + 10, w, 1); }
  return label(o, name, cx, base - up + 13, '#ffe08f');
}

/** Chicken and rice: pots steaming under a striped awning, and the name on a board above. */
function stallRice(): Sprite {
  const s = new Surface(124, 106), g = new Surface(124, 106), base = 100, cx = 62, top = base - 46;
  for (const x of [cx - 28, cx + 25]) s.rect(x, top - 28, 3, 74, planks(OAK, x, 3));
  s.rect(cx - 27, top + 12, 54, 26, (x, y) => mix(planks(WOOD, 38, 5)(x, y), 0x1d1a38, 0.45)); g.rect(cx - 27, top + 12, 54, 20, (x, y) => mix(0xffb050, 0x6a3040, clamp(Math.hypot(x - cx, y - top - 14) / 30)));
  s.rect(cx - 31, base - 19, 62, 4, OAK[4]); s.rect(cx - 31, base - 15, 62, 1, OAK[0]); s.rect(cx - 29, base - 14, 58, 14, (x) => (Math.floor((x - cx + 29) / 8) & 1 ? 0xf6ead0 : 0x3c78b8)); s.rect(cx - 29, base - 2, 58, 2, OAK[1]);
  // a pot of yellow rice, one of black beans, and a plate of roast chicken
  for (const [x, c, d] of [[-20, 0xf8d860, 0xd8a838], [16, 0x5a3c4c, 0x3c2838]]) { s.rect(cx + x - 7, base - 27, 15, 8, (i) => (i < cx + x - 3 ? 0x9aa0bc : i > cx + x + 4 ? 0x565878 : 0x767c9c)); s.rect(cx + x - 8, base - 28, 17, 2, 0xc4cade); for (let i = -6; i < 7; i++) s.rect(cx + x + i, base - 30 - (hash(i, x, 39) > 0.4 ? 1 : 0), 1, 3, i & 1 ? c : d); }
  s.rect(cx - 9, base - 21, 17, 2, 0xffffff); for (let y = 0; y < 8; y++) { const n = Math.round(Math.sin((y + 1) / 9 * 3.1) * 6); s.rect(cx - 1 - n, base - 29 + y, n * 2 + 1, 1, (x) => (x < cx - 2 ? 0xf0a850 : x > cx + 3 ? 0xa85c30 : 0xd08038)); } s.rect(cx + 5, base - 25, 5, 2, 0xf6ead0);
  for (const [x, y] of [[-20, 38], [-18, 42], [-21, 46], [15, 37], [17, 41], [0, 36]]) s.rect(cx + x, base - y, 1, 3, 0xffffff);
  for (let y = 0; y < 15; y++) { const w = 29 + y * 0.35; for (let x = Math.round(-w); x <= w; x++) if (!(y > 11 && Math.abs(((x + 60) % 8) - 3.5) > 16 - y)) s.set(cx + x, top + y, mix(Math.floor((x / w) * 4.5 + 10) & 1 ? 0xd8604c : 0xf6ead0, OUTLINE, y > 10 ? 0.28 : y / 45)); }
  s.rect(cx - 53, top - 32, 106, 17, planks(WOOD, 40, 6, false)); s.rect(cx - 53, top - 32, 106, 1, OAK[4]); s.rect(cx - 53, top - 16, 106, 1, WOOD[0]); g.rect(cx - 53, top - 31, 106, 15, 0x7c4034);
  return label(done(s, base, g, [{ x: 0, y: -28, r: 60 }, { x: 0, y: -70, r: 50 }]), 'Chicken and rice', cx, top - 27, '#ffe08f');
}

/** A red and green parrot on a stand of its own. */
function parrot(seed: number): Sprite {
  const s = new Surface(40, 76), base = 72, x = 20;
  s.rect(x - 1, 30, 3, base - 30, planks(OAK, 41, 3)); s.rect(x - 11, 30, 23, 3, OAK[3]); s.rect(x - 11, 32, 23, 1, OAK[0]); fernAt(s, x, base);
  const c = seed & 1 ? [0xf08070, 0xe04840, 0xa82c44] : [0xa8e070, 0x58b84c, 0x2f8044];
  for (let y = 0; y < 20; y++) { const n = y < 7 ? 3 + (y > 1 ? 1 : 0) : y < 14 ? 4 : 2; s.rect(x - n, 10 + y, n * 2, 1, (i) => c[i < x - 1 ? 0 : i < x + 2 ? 1 : 2]); }
  s.rect(x - 5, 17, 4, 11, 0x3c78d0); s.rect(x - 5, 17, 1, 9, 0x78b0f0); s.rect(x - 4, 26, 3, 3, 0xf8d050); s.rect(x - 1, 30, 3, 12, c[1]); s.rect(x + 1, 30, 1, 12, 0x3c78d0);
  s.rect(x + 1, 12, 3, 4, 0xffffff); s.rect(x + 2, 13, 1, 2, OUTLINE); s.rect(x + 4, 13, 3, 3, 0xf0c050); s.rect(x + 5, 16, 1, 2, 0x5a4a58);
  return done(s, base);
}
function fernAt(s: Surface, x: number, base: number) { for (let k = 0; k < 7; k++) { const a = -2.8 + k * 0.42; for (let u = 0; u < 1; u += 0.08) s.rect(x + Math.cos(a) * 14 * u, base + Math.sin(a) * 14 * u + u * u * 8, 2, 2, PALM[1 + (k % 3)]); } }

/** A big old American car, kept shining. */
function oldCar(seed: number): Sprite {
  const s = new Surface(108, 48), g = new Surface(108, 48), base = 44, a = 0x9ff0e0, b = 0x54c4bc, c = 0x2f8c94, CHROME = [0xffffff, 0xd8e0f0, 0x98a0c0];
  const roof = (x: number) => (x < 34 || x > 74 ? 99 : 10 + Math.round((Math.abs(x - 54) / 20) ** 4 * 11));
  for (let x = 4; x < 104; x++) {
    const hood = x < 34 ? 23 - Math.round(((x - 4) / 30) * 2) + (x < 9 ? 9 - x : 0) : x > 74 ? 21 + (x > 98 ? (x - 98) * 2 : x > 88 ? -2 : 0) : 21;
    for (let y = hood; y < base - 5; y++) s.set(x, y, y === hood ? 0xffffff : y > 32 ? (y === 33 ? CHROME[0] : 0xfaf2e2) : y < hood + 4 ? a : y > 29 ? c : b);
    for (let y = roof(x); y < 21; y++) s.set(x, y, y < roof(x) + 3 ? 0xfaf2e2 : x === 54 || x === 38 || x === 70 ? 0xfaf2e2 : pick([0xd8f4ff, 0x8cc4e4, 0x5c8cbc], fbm((x + y) / 6, 0, seed)));
  }
  for (const x of [25, 83]) for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j); if (d < 8.4) s.set(x + i, base - 7 + j, d > 5.6 ? 0x34304e : d > 4.4 ? 0xffffff : d > 2 ? CHROME[i + j < 0 ? 0 : 2] : CHROME[1]); else if (d < 10 && j < 0) s.set(x + i, base - 7 + j, c); }
  s.rect(2, base - 12, 8, 4, CHROME[1]); s.rect(2, base - 12, 8, 1, CHROME[0]); s.rect(98, base - 12, 8, 4, CHROME[1]); s.rect(2, base - 9, 104, 1, CHROME[2]);
  for (const t of [s, g]) { t.rect(4, 26, 4, 4, 0xfff0b0); t.rect(100, 24, 3, 4, 0xf05040); } s.rect(58, 25, 5, 1, CHROME[0]);
  return done(s, base, g, [{ x: -50, y: -16, r: 26 }]);
}

function surfRack(): Sprite {
  const s = new Surface(64, 78), base = 74;
  s.rect(6, 44, 52, 4, planks(OAK, 42, 6, false)); for (const x of [8, 53]) s.rect(x, 38, 4, base - 38, planks(OAK, x, 3));
  ([[17, 0xf08c74, 0xfaf2e2], [32, 0x64c0d8, 0xfff0a0], [47, 0xf8d860, 0xe86c50]] as const).forEach(([x, c, d], k) => { for (let y = 0; y < 64 - k * 3; y++) { const u = y / (64 - k * 3), n = Math.round(Math.sin(Math.min(1, u * 0.8 + 0.12) * 3.1) * 7); for (let i = -n; i <= n; i++) s.set(x + i, base - 64 + k * 3 + y, i === 0 ? d : Math.abs(u - 0.4) < 0.07 ? d : i < -n * 0.4 ? mix(c, 0xffffff, 0.4) : i > n * 0.5 ? mix(c, OUTLINE, 0.25) : c); } });
  s.rect(6, 56, 52, 4, planks(OAK, 43, 6, false));
  return done(s, base);
}

function volley(): Sprite {
  const s = new Surface(124, 66), base = 62;
  for (const x of [8, 113]) s.rect(x, 8, 4, base - 8, (i, j) => (j % 13 === 0 ? BAMBOO[3] : BAMBOO[Math.min(3, i - x)]));
  for (let x = 12; x < 113; x++) for (let y = 12; y < 34; y++) if (x % 5 === 0 || y % 5 === 2) s.set(x, y, 0xe4ecf8); s.rect(12, 11, 101, 3, 0xffffff); s.rect(12, 13, 101, 1, 0xb4c0e0); s.rect(12, 33, 101, 2, 0xffffff);
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (Math.hypot(i, j) < 6.4) s.set(30 + i, base - 6 + j, Math.abs(i + j * 0.6) < 0.8 || Math.abs(j - i * 0.4) < 0.6 ? 0x9098c0 : i + j > 4 ? 0xe0b45a : i < -1 ? 0xffffff : 0xffe08f);
  return done(s, base);
}

function shells(seed: number): Sprite {
  const s = new Surface(46, 16), base = 13;
  for (let k = 0; k < 5; k++) { const a = -1.57 + k * 1.257; for (let u = 0; u < 6; u++) s.rect(12 + Math.cos(a) * u, base - 5 + Math.sin(a) * u * 0.8, 2, 2, u < 3 ? 0xf8a070 : 0xe87c5c); }
  for (let y = 0; y < 6; y++) s.rect(28 - y, base - 6 + y, y * 2 + 1, 1, (x) => ((x + seed) % 3 ? 0xffe4dc : 0xf0b0a8)); s.rect(38, base - 3, 4, 3, 0xe4d4f4); s.rect(38, base - 3, 2, 1, 0xffffff);
  return done(s, base);
}

/** Out over the water from the last dry sand. Its deck is 18 above the beach. */
function jetty(x: number): Sprite {
  const beach = groundAt(MAPS.cuba.goal), base = groundAt(x) - 2 - beach + JETTY.up + 32, deck = 32, w = JETTY.w, s = new Surface(w + 44, base + 26), x0 = 26;
  for (let i = 8; i < w; i += 24) { s.rect(x0 + i, deck - 9, 5, base - deck + 30, planks(WOOD, i, 3)); s.rect(x0 + i, deck - 10, 5, 2, OAK[4]); }
  for (let i = 0; i < 24; i++) s.rect(x0 - 24 + i, deck + 17 - Math.round((i / 24) * 17), 1, 6, (a, y) => (a % 6 === 0 ? OAK[0] : pick(OAK, 0.6 + (hash(a, y, 44) - 0.5) * 0.4)));
  s.rect(x0, deck, w, 6, (i, y) => (i % 9 === 0 ? OAK[0] : y === deck ? OAK[4] : pick(OAK, 0.55 + (hash(Math.floor(i / 9), 0, 45) - 0.5) * 0.4))); s.rect(x0, deck + 6, w, 2, WOOD[1]);
  for (let i = 0; i + 24 < w - 6; i += 24) for (let u = 0; u <= 24; u++) s.set(x0 + i + 10 + u, deck - 7 + 4 * 4 * (u / 24) * (1 - u / 24), 0xe8d8b0);
  const ring = x0 + 58; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i, j); if (d < 6.5 && d > 3) s.set(ring + i, deck + 9 + j, Math.abs(i) < 2 || Math.abs(j) < 2 ? 0xe84c48 : 0xffffff); }
  return { ...done(s, base), ox: x0 + (w >> 1) };
}

/** The finish: a bamboo arch at the water's edge, with the line right under its middle. */
function oceanFinish(): Sprite {
  const s = new Surface(140, 122), g = new Surface(140, 122), base = 116, cx = 70;
  for (const x of [cx - 50, cx + 45]) s.rect(x, 18, 6, base - 18, (i, y) => (y % 14 === 0 ? BAMBOO[3] : BAMBOO[Math.min(3, (i - x) >> 1)]));
  s.rect(cx - 60, 14, 120, 35, planks(WOOD, 46, 9, false)); s.rect(cx - 60, 14, 120, 2, BAMBOO[0]); s.rect(cx - 60, 47, 120, 2, BAMBOO[3]); s.rect(cx - 60, 14, 2, 35, BAMBOO[1]); s.rect(cx + 58, 14, 2, 35, BAMBOO[3]);
  for (let x = cx - 58; x < cx + 58; x++) for (let y = 41; y < 47; y++) s.set(x, y, ((x - cx + 58) / 3 | 0) + ((y - 41) / 3 | 0) & 1 ? OUTLINE : 0xffffff);
  // thatch along the top, flowers at the corners, and lanterns
  for (let x = cx - 66; x < cx + 66; x++) { const h = 8 + noise(x / 4, 0, 47) * 4, d = hash(x, 0, 48) * 5; for (let j = 0; j < h + d; j++) s.set(x, 5 + j, pick(THATCH, j / 15 + (hash(x, j, 49) - 0.5) * 0.4)); }
  for (const x of [cx - 58, cx + 56]) for (const [i, j, c] of [[0, 0, 0xf0709c], [-5, 3, 0xffe08f], [5, 3, 0xff9a7c]]) { s.rect(x + i - 2, 12 + j, 5, 3, c); s.rect(x + i - 1, 11 + j, 3, 5, c); s.set(x + i, 13 + j, 0xffffff); }
  const lights = [cx - 36, cx + 36].map((x) => { s.rect(x, 49, 1, 5, IRON); for (const t of [s, g]) { t.rect(x - 3, 54, 7, 8, 0xffb850); t.rect(x - 2, 55, 3, 6, 0xffe59a); } s.rect(x - 2, 53, 5, 1, IRON); s.rect(x - 2, 62, 5, 1, IRON); return { x: x - cx, y: 58 - base, r: 46 }; });
  return label(label(done(s, base, g, lights), 'Last one in', cx, 18, '#ffe9b0'), 'Finish', cx, 27, '#ffffff', 2);
}

/** A house in the street behind: pastel, with arches below and a balcony. */
export function casa(seed: number): Sprite {
  const w = 74 + (seed % 3) * 14, h = 84 + (seed % 4) * 12, s = new Surface(w + 16, h + 26), g = new Surface(w + 16, h + 26), base = h + 20, [a, b] = PASTELS[seed % 6], x0 = 8, n = Math.floor(w / 24);
  s.rect(x0, base - h, w, h, (x, y) => mix(x > x0 + w * 0.72 ? b : a, 0xffffff, (noise(x / 9, y / 7, seed) - 0.5) * 0.24 + 0.05));
  for (const y of [base - h - 3, base - 46]) { s.rect(x0 - 3, y, w + 6, 4, 0xffffff); s.rect(x0 - 3, y + 3, w + 6, 1, 0xb8a8c0); }
  if (seed & 1) for (let j = 0; j < 14; j++) s.rect(x0 - 4 + j, base - h - 3 - j, w + 8 - j * 2, 1, (x) => CLAY[(x + j * 2) % 7 < 3 ? 3 : (x + j * 2) % 7 < 6 ? 2 : 1]);
  for (let i = 0; i < n; i++) {
    const x = x0 + (w / n) * (i + 0.5);
    for (const [y0, tall] of [[base - 36, 36], [base - h + 11, 26]]) for (let j = 0; j < tall; j++) for (let k = -6; k <= 6; k++) { if (j < 6 && Math.hypot(k, j - 6) > 6.5) continue; const lit = y0 > base - 40 ? 0xffcf6b : 0xffe59a; s.set(x + k, y0 + j, Math.abs(k) === 6 ? 0xffffff : k === 0 || j % 9 === 8 ? 0x3c8680 : 0x4a5c9c); if (Math.abs(k) < 6 && k && j % 9 !== 8 && (i + seed) % 3) g.set(x + k, y0 + j, lit); }
  }
  for (let x = x0; x < x0 + w; x += 3) s.rect(x, base - 58, 1, 12, IRON); s.rect(x0 - 2, base - 58, w + 4, 1, IRON);
  return done(s, base, g);
}

export const CUBA_PROPS = {
  reception, column, sofa, pottedPalm, clocks, bottleWall, piano, congas, havana, hibiscus, torch, firepit, stallRice, banana, fern, parrot, oldCar, surfRack, volley, shells, jetty, oceanFinish,
  poolBar: () => thatchBar('Pool bar', 50, 72, 0x64c0d8), tikiBar: () => thatchBar('Beach bar', 51, 72, 0xf08c74),
  palm: (x) => palm(104 + Math.round(hash(x, 7) * 28), Math.round((hash(x, 8) - 0.5) * 16), x), palmLean: (x) => palm(100 + Math.round(hash(x, 7) * 20), hash(x, 9) > 0.5 ? 42 : -42, x),
  jungleTree: (x) => jungleTree(200 + Math.round(hash(x, 7) * 30), x),
} satisfies Partial<Record<PropKind, (x: number) => Sprite>>;

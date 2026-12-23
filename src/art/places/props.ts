import type { PlatformKind, PropKind } from '../../maps/level.ts';
import { STALL_UP } from '../../maps/level.ts';
import type { Sprite } from './buildings.ts';
import { cubaPlatform } from './cuba/platforms.ts';
import { CUBA_PROPS } from './cuba/props.ts';
import { finishArch, massCottage } from './cottage.ts';
import { drawText } from '../tools/font.ts';
import { beacon, lanternDeck, lanternGate, lanternTree, rack, snowLight } from './lanterns.ts';
import { COOL_STONE, LEAVES, OAK, OUTLINE, SNOW, WARM_STONE, WOOD, icicles, isTropical, planks, puff, snowCap, stone, type Circle } from '../tools/materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick } from '../tools/surface.ts';

const NEEDLES = [0x4f8a80, 0x3a7070, 0x2b5560, 0x213f50, 0x1a2e40];
const ICE = [0xf4fdff, 0xc9effb, 0x98d6f0, 0x68b2de, 0x4a8bc4, 0x3a66a2];
const IRON = 0x33304a;

/** Finish a prop whose anchor is the middle of its base. */
const done = (s: Surface, base: number, glow?: Surface, lights: Sprite['lights'] = []): Sprite =>
  ({ img: s.toCanvas(), glow: glow?.toCanvas(), ox: s.w >> 1, oy: base, lights });

export function pine(h: number, seed: number): Sprite {
  const half = Math.round(h * 0.31), s = new Surface(half * 2 + 12, h + 10), cx = s.w >> 1, base = h + 4;
  s.rect(cx - 2, base - 12, 5, 12, planks(WOOD, seed, 2));
  const tiers = Math.round(h / 15);
  for (let k = 0; k < tiers; k++) {
    // painted bottom tier first so upper branches overlap it
    const t = 1 - k / tiers, y1 = 4 + (h - 8) * t, th = (h / tiers) * 1.75, w1 = half * (0.2 + 0.8 * t);
    for (let y = Math.round(y1 - th); y <= y1; y++) {
      const v = clamp((y - y1 + th) / th), w = Math.min(w1 * (0.12 + 0.88 * v ** 0.85), (y - 2) * 0.55);
      for (let x = Math.round(-w - 2); x <= w + 2; x++) {
        const tooth = (hash(x + 99, k, seed) - 0.5) * 5 * v;
        if (Math.abs(x) > w + tooth * 0.5 || y > y1 - Math.abs(x / w1) * 1.5 + tooth) continue;
        const n = noise((x + 60) / 3.4, y / 2.4, seed + k), side = x / (w1 + 1);
        const snow = v < 0.55 + n * 0.36 - Math.max(0, side) * 0.22;
        s.set(cx + x, y, snow
          ? pick(SNOW, 0.02 + v * 0.3 + Math.max(0, side) * 0.38 + (n - 0.5) * 0.28)
          : pick(NEEDLES, 0.3 + v * 0.35 + side * 0.25 + (hash(x, y, seed) - 0.5) * 0.35));
      }
    }
  }
  snowCap(s, cx - 14, cx + 15, base + 2, 5, seed);
  return done(s, base);
}

function bare(seed: number): Sprite {
  const s = new Surface(110, 120), base = 114, tips: [number, number][] = [];
  const grow = (x: number, y: number, a: number, len: number, t: number, id: number) => {
    const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
    s.line(x, y, x1, y1, (i, j) => pick([0x3b2c40, 0x523c48, 0x6d5054], noise(i / 2, j / 4, seed)), t);
    tips.push([x1, y1]);
    if (len < 7) return;
    const n = t > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) grow(x1, y1, a + (i - (n - 1) / 2) * 0.72 + (hash(id, i, seed) - 0.5) * 0.5, len * (0.66 + hash(id, i, seed + 1) * 0.14), Math.max(1, t - 1), id * 3 + i + 1);
  };
  grow(55, base, -Math.PI / 2 + 0.06, 33, 5, 1);
  // snow lies on whatever faces up
  for (let x = 0; x < s.w; x++) for (let y = 2; y < base - 6; y++) {
    if (s.filled(x, y) && !s.filled(x, y - 1) && hash(x >> 1, y >> 2, seed) > 0.25) { s.set(x, y - 1, SNOW[0]); s.set(x, y, SNOW[2]); y += 2; }
  }
  snowCap(s, 40, 72, base + 2, 6, seed);
  return done(s, base);
}

function bush(seed: number, pal: readonly number[], snowy: number): Sprite {
  const s = new Surface(52, 40), base = 36, c: Circle[] = [];
  for (let i = 0; i < 9; i++) c.push([26 + (hash(i, 0, seed) - 0.5) * 32, base - 5 - hash(i, 1, seed) * 15 * (1 - Math.abs(i - 4) / 7), 5 + hash(i, 2, seed) * 5]);
  puff(s, c, pal, seed, 0.8);
  for (let y = 0; y < base; y++) for (let x = 0; x < s.w; x++) {
    if (s.filled(x, y) && fbm(x / 5, y / 4, seed + 3) > 0.33 + (y / base) * 0.42 - snowy) s.set(x, y, pick(SNOW, noise(x / 3, y / 2.4, seed) * 0.4 + (y / base) * 0.3 - 0.12));
  }
  snowCap(s, 4, 49, base + 2, 5, seed + 5);
  return done(s, base);
}

function barrel(): Sprite {
  const s = new Surface(26, 30), base = 27, wood = planks(OAK, 3, 4);
  for (let y = 7; y < base; y++) {
    const v = (y - 17) / 10, w = Math.round(9.6 - v * v * 2);
    for (let x = -w; x <= w; x++) {
      const hoop = y === 11 || y === 12 || y === 22 || y === 23;
      s.set(13 + x, y, mix(hoop ? 0x5c5a72 : wood(x + 20, y), 0x2a2140, clamp(x / w * 0.55 + 0.05) + (x === -w ? 0.4 : 0)));
    }
  }
  snowCap(s, 3, 24, 8, 6, 4);
  snowCap(s, 1, 9, base + 1, 3, 5);
  return done(s, base);
}

export function crates(w: number): Surface {
  const s = new Surface(w + 6, 26);
  s.rect(3, 6, w, 19, planks(OAK, 8, 5, false));
  for (const x of [3, 3 + w / 2 - 1]) {
    s.rect(x, 6, w / 2, 2, OAK[3]); s.rect(x, 22, w / 2, 3, OAK[1]);
    s.rect(x, 6, 3, 19, OAK[3]); s.rect(x + w / 2 - 3, 6, 3, 19, OAK[1]);
    s.line(x + 3, 21, x + w / 2 - 4, 8, OAK[2], 2);
    s.rect(x + w / 2 - 1, 6, 1, 19, OAK[0]);
  }
  snowCap(s, 1, w + 5, 7, 5, w);
  return s;
}

function lamp(): Sprite {
  const s = new Surface(30, 74), g = new Surface(30, 74), base = 70;
  s.rect(14, 22, 3, base - 22, (x, y) => (x === 14 ? 0x5d5a78 : x === 16 ? 0x221f36 : y % 9 === 0 ? 0x5d5a78 : IRON));
  s.rect(12, base - 9, 7, 9, IRON); s.rect(12, base - 9, 7, 1, 0x5d5a78); s.rect(10, base - 2, 11, 3, IRON);
  s.rect(9, 26, 13, 2, IRON); s.rect(12, 24, 7, 2, IRON);
  for (let y = 0; y < 13; y++) {
    const w = 5 - Math.floor(y / 5);
    for (let x = -w; x <= w; x++) {
      const bar = Math.abs(x) === w || x === 0;
      s.set(15 + x, 11 + y, bar ? IRON : pick([0xf6c667, 0xffe08f, 0xfff3c4], noise(x / 2, y / 3, 1)));
      if (!bar) g.set(15 + x, 11 + y, y > 3 && y < 10 ? 0xfff3c4 : 0xffd77a);
    }
  }
  s.rect(9, 9, 13, 2, IRON); s.rect(12, 7, 7, 2, IRON);
  snowCap(s, 7, 24, 9, 7, 9); snowCap(s, 7, 24, base + 2, 4, 3);
  return done(s, base, g, [{ x: 0, y: -53, r: 66 }]);
}

function well(): Sprite {
  const s = new Surface(66, 78), base = 72;
  s.rect(17, 24, 4, 32, planks(WOOD, 2, 3)); s.rect(46, 24, 4, 32, planks(WOOD, 5, 3));
  s.rect(19, 34, 29, 3, OAK[2]); s.rect(32, 36, 1, 12, 0xd8c39a); s.rect(29, 46, 8, 7, planks(OAK, 4, 3)); s.rect(29, 48, 8, 1, IRON);
  s.rect(13, 54, 41, base - 54, (x, y) => mix(stone(WARM_STONE, 6, 6, 9)(x, y), 0x272a4c, clamp((x - 24) / 48)));
  s.rect(11, 51, 45, 5, stone(WARM_STONE, 7, 5, 9));
  snowCap(s, 10, 30, 52, 4, 2); snowCap(s, 36, 57, 52, 5, 6);
  for (let x = 8; x < 60; x++) { const y = 11 + Math.abs(x - 33.5) * 0.62; s.rect(x, y, 1, 5, WOOD[2]); s.rect(x, y + 5, 1, 1, OUTLINE); }
  snowCap(s, 5, 62, (x) => 12 + Math.abs(x - 33.5) * 0.62, 9, 12);
  icicles(s, 8, 59, (x) => 15 + Math.abs(x - 33.5) * 0.62, 6, 14);
  snowCap(s, 6, 61, base + 2, 6, 15);
  return done(s, base);
}

function fence(): Sprite {
  const s = new Surface(64, 32), base = 28;
  s.rect(3, 13, 58, 3, planks(OAK, 4, 4, false)); s.rect(3, 21, 58, 3, planks(OAK, 5, 4, false));
  for (let x = 4; x < 60; x += 13) { s.rect(x, 8, 5, 20, planks(OAK, x, 3)); s.rect(x + 4, 8, 1, 20, OAK[0]); snowCap(s, x - 1, x + 6, 8, 4, x); }
  for (let x = 9; x < 56; x += 13) snowCap(s, x, x + 8, 13, 2, x);
  snowCap(s, 0, 64, base + 2, 5, 6);
  return done(s, base);
}

function snowman(): Sprite {
  const s = new Surface(46, 52), base = 48, pal = [SNOW[0], SNOW[0], SNOW[1], SNOW[2], SNOW[3], SNOW[4]];
  s.line(12, 27, 3, 18, WOOD[1]); s.line(6, 21, 3, 23, WOOD[1]); s.line(33, 27, 42, 19, WOOD[1]); s.line(39, 22, 43, 23, WOOD[1]);
  puff(s, [[22, 38, 11]], pal, 2, 0.12); puff(s, [[22, 25, 8]], pal, 3, 0.12); puff(s, [[22, 14, 6.5]], pal, 4, 0.12);
  s.rect(15, 18, 15, 3, 0xc7463c); s.rect(26, 20, 4, 9, 0xc7463c); s.rect(26, 27, 4, 1, 0xf3d9a0); s.rect(15, 20, 15, 1, 0x8f2d35);
  s.rect(14, 8, 17, 2, 0x2f2a44); s.rect(17, 0, 11, 8, 0x3a3554); s.rect(17, 6, 11, 2, 0xc7463c);
  s.rect(21, 12, 2, 2, OUTLINE); s.rect(26, 12, 2, 2, OUTLINE); s.rect(24, 14, 7, 2, 0xf08a34);
  for (const y of [24, 29, 35]) s.rect(23, y, 2, 2, OUTLINE);
  snowCap(s, 8, 38, base + 2, 5, 6);
  return done(s, base);
}

function fountain(): Sprite {
  const s = new Surface(96, 84), base = 78, cx = 48, st = stone(WARM_STONE, 9, 6, 11);
  const shade = (x: number, y: number) => mix(st(x, y), 0x272a4c, clamp((x - cx + 10) / 80));
  s.rect(cx - 4, 26, 9, 40, shade);
  const bowl = (y: number, r: number, h: number) => {
    for (let j = 0; j < h; j++) { const w = r * (1 - (j / h) ** 2 * 0.55); s.rect(cx - w, y + j, w * 2 + 1, 1, shade); }
    s.rect(cx - r - 1, y - 2, r * 2 + 3, 3, WARM_STONE[4]);
  };
  bowl(28, 15, 7);
  bowl(60, 41, 18);
  // frozen water: sheets of ice hanging from both bowls
  const fall = (x0: number, x1: number, y: number, max: number, seed: number) => {
    for (let x = x0; x < x1; x++) {
      const n = noise(x / 2.6, 0, seed), len = max * (0.45 + n * 0.6);
      for (let j = 0; j < len; j++) s.set(x, y + j, pick(ICE, hash(x, 0, seed) * 0.45 + (j / len) * 0.3));
    }
  };
  fall(cx - 14, cx - 7, 29, 30, 1); fall(cx + 7, cx + 15, 29, 28, 2); fall(cx - 5, cx + 6, 12, 18, 3);
  fall(cx - 32, cx - 24, 60, 14, 4); fall(cx + 14, cx + 26, 60, 12, 5);
  puff(s, [[cx, 13, 5]], ICE, 4, 0.3);
  snowCap(s, cx - 17, cx + 18, 27, 5, 5); snowCap(s, cx - 43, cx - 14, 58, 5, 6); snowCap(s, cx + 8, cx + 44, 58, 6, 7);
  snowCap(s, 1, 95, base + 2, 6, 8);
  return done(s, base);
}

function bigTree(): Sprite {
  const h = 138, tree = pine(h, 77), s = new Surface(tree.img.width, tree.img.height + 14), base = tree.oy + 14;
  const g = new Surface(s.w, s.h), cx = s.w >> 1;
  // repaint the pine, then dress it
  const src = tree.img.getContext('2d')!.getImageData(0, 0, tree.img.width, tree.img.height);
  s.data.set(src.data, 14 * s.w * 4);
  const bulbs = [0xff5a4a, 0xffd257, 0x6fd3ff, 0xff9ad1, 0x9df07a];
  for (let k = 0; k < 6; k++) {
    const y0 = 40 + k * 18, w = 7 + k * 6.3;
    for (let i = 0; i <= w * 2; i++) {
      const x = cx - w + i, y = y0 + Math.sin((i / (w * 2)) * Math.PI) * 5 + i * 0.12;
      if (!s.filled(x, y)) continue;
      if (i % 6 === 3) {
        const c = bulbs[(i + k * 2) % 5];
        s.rect(x, y, 3, 3, c); s.set(x, y, 0xffffff); g.rect(x, y, 3, 3, c); g.set(x + 1, y + 1, 0xffffff);
      } else s.set(x, y, 0x27424c);
    }
  }
  const star = (t: Surface, c: number, d: number) => {
    t.rect(cx - 1, 5, 3, 13, c); t.rect(cx - 6, 9, 13, 3, c); t.rect(cx - 3, 8, 7, 7, c); t.rect(cx - 4, 15, 3, 2, d); t.rect(cx + 2, 15, 3, 2, d);
  };
  star(s, 0xffd257, 0xe0a13a); star(g, 0xffe9a0, 0xffd257);
  s.rect(cx - 9, base - 8, 19, 9, planks(OAK, 5, 4)); s.rect(cx - 9, base - 6, 19, 1, IRON);
  const gift = (x: number, w: number, hh: number, c: number, r: number) => { s.rect(x, base - hh, w, hh, c); s.rect(x + w - 2, base - hh, 2, hh, mix(c, OUTLINE, 0.35)); s.rect(x + w / 2 - 1, base - hh - 1, 2, hh + 1, r); s.rect(x, base - hh * 0.6, w, 2, r); };
  gift(cx - 31, 14, 11, 0xc7463c, 0xffd257); gift(cx - 19, 9, 8, 0x315899, 0xf1f6ff); gift(cx + 14, 16, 13, 0x33725f, 0xffd257);
  snowCap(s, cx - 38, cx + 38, base + 2, 5, 5);
  return done(s, base, g, [{ x: 0, y: -132, r: 60 }, { x: 0, y: -80, r: 80 }, { x: 0, y: -36, r: 90 }]);
}

export function tower(): Sprite {
  const s = new Surface(84, 214), g = new Surface(84, 214), base = 208, cx = 42, l = 22, r = 62;
  const warm = stone(WARM_STONE, 21, 7, 12), cool = stone(COOL_STONE, 21, 7, 12);
  s.rect(l, 66, r - l, base - 66, (x, y) => (x > r - 12 ? cool(x, y) : mix(warm(x, y), 0x272a4c, clamp((x - 44) / 60))));
  for (const y of [66, 112, 160]) { s.rect(l - 3, y, r - l + 6, 5, stone(WARM_STONE, y, 5, 9)); snowCap(s, l - 5, r + 5, y, 4, y); }
  // clock
  for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) {
    const d = Math.hypot(x, y);
    if (d > 13.6) continue;
    const face = d < 10.6;
    s.set(cx + x, 91 + y, d > 12.4 ? OUTLINE : !face ? OAK[3] : 0xf6ead0);
    if (face) g.set(cx + x, 91 + y, 0xffe9b0);
  }
  for (const t of [s, g]) {
    for (let i = 0; i < 12; i++) t.rect(cx + Math.cos(i * Math.PI / 6) * 8.6, 91 + Math.sin(i * Math.PI / 6) * 8.6, 1, 1, OUTLINE);
    t.line(cx, 91, cx, 84, OUTLINE, 2); t.line(cx, 91, cx + 5, 94, OUTLINE, 2);
  }
  for (const y of [124, 172]) for (let j = 0; j < 22; j++) for (let i = -4; i <= 4; i++) {
    if (j < 4 && Math.hypot(i, j - 4) > 4.4) continue;
    const bar = i === 0 || j === 11 || Math.abs(i) === 4 || j === 21;
    s.set(cx - 3 + i, y + j, bar ? WOOD[1] : pick([0x2c4a86, 0x3b64a8, 0x5486c9], noise(i / 3 + 9, j / 5, y)));
    if (!bar) g.set(cx - 3 + i, y + j, 0xffcf6b);
  }
  // steep snowy spire
  for (let y = 14; y < 68; y++) {
    const w = 3 + ((y - 14) / 54) ** 1.15 * 24;
    for (let x = Math.round(-w); x <= w; x++) {
      const n = fbm((x + 40) / 8, y / 4, 3);
      s.set(cx + x, y, y > 63 ? WOOD[0] : pick([SNOW[0], SNOW[0], SNOW[1], SNOW[2], SNOW[3], SNOW[4]], n * 0.6 + (x / w) * 0.33 - 0.02));
    }
  }
  icicles(s, l - 5, r + 6, () => 65, 11, 8);
  s.rect(cx, 3, 1, 13, 0xe0b45a); s.rect(cx - 4, 6, 9, 1, 0xe0b45a); s.rect(cx - 1, 11, 3, 3, 0xe0b45a);
  snowCap(s, l - 8, r + 8, base + 2, 7, 9);
  return done(s, base, g, [{ x: 0, y: -117, r: 60 }, { x: -3, y: -74, r: 34 }, { x: -3, y: -26, r: 34 }]);
}

export function icefall(seed: number): Sprite {
  const s = new Surface(120, 168), base = 162, rock = stone(COOL_STONE, seed, 13, 21);
  for (let x = 4; x < 116; x++) {
    const e = Math.min(x - 4, 116 - x) / 22;
    const top = 20 + (1 - clamp(e)) ** 1.6 * 90 + Math.floor(noise(x / 11, 0, seed) * 5) * 6;
    for (let y = Math.round(top); y < base; y++) {
      const crack = fbm(x / 13, y / 21, seed);
      s.set(x, y, mix(rock(x + Math.round(noise(y / 9, 0, seed) * 6), y), crack > 0.55 ? 0x272a4c : 0x9db4dc, crack > 0.55 ? 0.35 : 0.16));
    }
    const mid = Math.abs(x - 60 + Math.sin(seed) * 8) / 27;
    if (mid < 1) for (let y = Math.round(top); y < base - noise(x / 3, 1, seed) * 10 + 2; y++) {
      const v = noise(x / 2.1, y / 46, seed + 2), bulge = Math.sin(y / 17 + noise(x / 8, 0, seed) * 4) * 0.13;
      if (mid < 0.78 + noise(x, y / 12, seed) * 0.22) s.set(x, y, pick(ICE, v * 0.8 + bulge + mid * 0.12));
    }
  }
  for (let y = 12; y < base; y++) for (let x = 3; x < 117; x++) if (s.filled(x, y) && !s.filled(x, y - 1)) {
    const th = 4 + noise(x / 7, 0, seed) * 4;
    for (let j = -3; j < th; j++) s.set(x, y + j, j > th - 2 ? SNOW[3] : j > th - 4 ? SNOW[2] : SNOW[0]);
    break;
  }
  for (const y0 of [66, 104]) for (let x = 14; x < 104; x++) if (hash(x, y0, seed) > 0.6 && s.filled(x, y0)) {
    const len = 5 + hash(x, y0 + 1, seed) * 15; for (let j = 0; j < len; j++) s.set(x, y0 + j, ICE[j < 3 ? 0 : j < len / 2 ? 1 : 2]);
  }
  snowCap(s, 0, 120, base + 3, 11, seed);
  return done(s, base);
}

function crystal(seed: number): Sprite {
  const s = new Surface(44, 50), g = new Surface(44, 50), base = 46;
  for (const [cx, lean, h, w] of [[14, -0.32, 24, 4], [31, 0.34, 28, 5], [22, 0.05, 40, 6]] as const) {
    for (let j = 0; j < h; j++) {
      const t = j / h, half = t > 0.72 ? w * (1 - (t - 0.72) / 0.28) : w * (0.75 + t * 0.34), x = cx + lean * j;
      for (let i = Math.round(-half); i <= half; i++) {
        const c = i < -half * 0.35 ? ICE[0] : i < half * 0.3 ? ICE[2] : ICE[4];
        s.set(x + i, base - j, i > half - 1 ? ICE[5] : c); g.set(x + i, base - j, i < 0 ? 0x9fe8ff : 0x4f9fe0, 90);
      }
    }
  }
  snowCap(s, 4, 41, base + 2, 7, seed);
  return done(s, base, g, [{ x: 0, y: -18, r: 34 }]);
}

function rock(seed: number): Sprite {
  const s = new Surface(58, 40), base = 36;
  puff(s, [[20, 26, 12], [37, 28, 11], [29, 21, 11]], [...COOL_STONE].reverse(), seed, 0.5);
  snowCap(s, 9, 47, (x) => 20 - Math.sqrt(Math.max(0, 1 - ((x - 28) / 21) ** 2)) * 7, 8, seed);
  snowCap(s, 2, 56, base + 2, 7, seed + 1);
  return done(s, base);
}

function woodpile(): Sprite {
  const s = new Surface(60, 40), base = 36;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) {
    const cx = 9 + i * 8.4 + r * 4.2, cy = base - 5 - r * 7.4;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y);
      if (d < 4.6) s.set(cx + x, cy + y, d > 3.5 ? WOOD[1] : d > 2.3 ? OAK[4] : d > 1.3 ? OAK[3] : OAK[4]);
    }
  }
  snowCap(s, 11, 48, 14, 7, 5); snowCap(s, 3, 15, 23, 4, 6); snowCap(s, 44, 56, 23, 4, 7); snowCap(s, 0, 60, base + 2, 4, 8);
  return done(s, base);
}

function sign(): Sprite {
  const s = new Surface(42, 50), base = 46;
  s.rect(19, 10, 4, 36, planks(OAK, 3, 3));
  s.rect(5, 14, 29, 11, planks(OAK, 6, 5, false)); s.rect(34, 16, 2, 7, OAK[2]); s.rect(36, 18, 2, 3, OAK[2]);
  s.rect(5, 24, 29, 1, OAK[0]); s.rect(10, 19, 16, 1, WOOD[0]); s.line(22, 16, 26, 19, WOOD[0]); s.line(22, 22, 26, 19, WOOD[0]);
  snowCap(s, 3, 38, 14, 5, 2); snowCap(s, 9, 33, base + 2, 5, 4);
  return done(s, base);
}

/** The town sign on the way into Beaverton. */
function beaverton(): Sprite {
  const s = new Surface(130, 74), base = 70;
  for (const x of [16, 109]) { s.rect(x, 12, 5, base - 12, planks(OAK, x, 3)); s.rect(x + 4, 12, 1, base - 12, OAK[0]); snowCap(s, x - 5, x + 10, base + 2, 5, x); }
  s.rect(6, 11, 118, 38, planks(WOOD, 12, 9, false));
  s.rect(6, 11, 118, 2, OAK[4]); s.rect(6, 11, 2, 38, OAK[4]); s.rect(6, 47, 118, 2, OAK[1]); s.rect(122, 11, 2, 38, OAK[1]);
  snowCap(s, 3, 127, 11, 7, 21); icicles(s, 10, 120, () => 49, 6, 22);
  const sprite = done(s, base), g = sprite.img.getContext('2d')!;
  drawText(g, 'Arriving at', 65, 18, 1, '#ffe9b0'); drawText(g, 'Beaverton', 65, 29, 2, '#ffffff');
  return sprite;
}

/** The town beaver, sitting up over the pond with a stick. */
function beaver(): Sprite {
  const s = new Surface(40, 38), base = 34, fur = [OAK[3], OAK[2], OAK[1], WOOD[1], WOOD[0]];
  s.line(12, base - 3, 2, base - 5, (x, y) => ((x + y) % 3 ? WOOD[0] : WOOD[1]), 5);
  puff(s, [[18, base - 9, 9]], fur, 5, 0.3); puff(s, [[21, base - 21, 6.5]], fur, 6, 0.3);
  s.rect(15, base - 28, 3, 3, OAK[1]);
  s.rect(25, base - 21, 4, 4, OAK[3]); s.rect(28, base - 22, 2, 2, OUTLINE); s.rect(26, base - 17, 2, 3, SNOW[0]); s.rect(23, base - 24, 2, 2, OUTLINE); s.set(23, base - 24, SNOW[0]);
  s.rect(20, base - 8, 5, 7, OAK[4]);
  s.line(20, base - 14, 34, base - 17, OAK[4], 2); s.rect(23, base - 14, 4, 3, OAK[1]);
  s.rect(17, base - 2, 11, 3, WOOD[1]);
  snowCap(s, 1, 38, base + 2, 5, 3);
  return done(s, base);
}

/** A villager caught short, squatting in the snow. The long coat keeps it decent. */
function squatter(coat: readonly number[], hat: number, paper: boolean, left: boolean): Sprite {
  const s = new Surface(46, 44), base = 40, SKIN = [0xf3c39c, 0xd99c78];
  const at = (x: number, y: number, w: number, h: number, c: number) => s.rect(left ? 46 - x - w : x, base - y, w, h, c);
  // what they came for, steaming
  at(2, 3, 8, 3, OAK[0]); at(3, 5, 6, 2, OAK[1]); at(5, 7, 3, 2, OAK[0]); at(3, 5, 2, 1, OAK[2]); at(5, 7, 1, 1, OAK[2]);
  for (const [x, y] of [[4, 12], [5, 14], [4, 16], [8, 11], [7, 13], [8, 15]]) at(x, y, 1, 2, SNOW[0]);
  // boots, trousers round the ankles, bare shins
  at(23, 3, 9, 3, WOOD[0]); at(22, 6, 9, 3, 0x3b5480); at(22, 6, 9, 1, 0x56709f); at(24, 9, 5, 3, SKIN[0]); at(24, 9, 1, 3, SKIN[1]);
  // coat, sitting low with the knees up
  at(12, 12, 9, 7, coat[1]); at(12, 6, 8, 1, coat[2]); at(18, 13, 12, 4, coat[1]); at(19, 9, 11, 1, coat[2]);
  at(14, 19, 10, 8, coat[1]); at(14, 19, 2, 9, coat[0]);
  // head, eyes squeezed shut, red with effort
  at(16, 27, 10, 8, SKIN[0]); at(16, 27, 2, 8, SKIN[1]); at(22, 24, 3, 1, OUTLINE); at(20, 25, 5, 1, WOOD[0]); at(21, 22, 3, 2, 0xe4705c); at(26, 23, 1, 2, SKIN[0]); at(23, 20, 2, 1, OUTLINE);
  at(15, 31, 11, 4, hat); at(14, 28, 13, 2, SNOW[2]); at(18, 33, 4, 2, SNOW[0]); at(15, 19, 9, 2, hat);
  // arms, resting on the knees
  at(19, 16, 10, 3, coat[0]); at(19, 13, 10, 1, coat[2]); at(28, 16, 3, 3, SKIN[0]);
  if (paper) { at(31, 22, 1, 12, SNOW[4]); at(32, 21, 8, 12, SNOW[0]); for (const y of [19, 17, 15, 13]) at(33, y, y === 19 ? 6 : 4 + (y >> 1) % 2, 1, SNOW[5]); }
  else { at(29, 27, 1, 2, 0x77b6e0); at(27, 31, 1, 2, 0x77b6e0); }
  snowCap(s, left ? 14 : 18, left ? 28 : 32, base + 2, 3, hat & 31); snowCap(s, 3, 43, base + 3, 4, hat & 15);
  return done(s, base);
}

const LITTLE_M = ['####.', '#.#.#', '#.#.#', '#.#.#'];
const LOGO = ['####...#...####..#.##', '#.#.#.#.#..#.#.#.##..', '#.#.#..#...#.#.#...#.', '#.#.#.#.##.#.#.#..##.', '#.#.#..#.#.#.#.#.....'];

/** The yellow M&M, a bit taller than a racer, holding up his tray, with a few others in the snow at his feet. */
function statue(): Sprite {
  const s = new Surface(46, 54), base = 49, cx = 22, YELLOW = [0xffee9a, 0xffdc50, 0xf8c832, 0xe0a428, 0xb87a24], SKIN = [0xf8c8a0, 0xe8a880, 0xc48264], INK = 0x2a2140;
  // a stone to stand on, then legs and shoes
  s.rect(cx - 12, base - 3, 25, 4, stone(COOL_STONE, 9, 4, 8)); s.rect(cx - 12, base - 3, 25, 1, COOL_STONE[4]);
  for (const [x, c] of [[cx - 5, SKIN[0]], [cx + 3, SKIN[1]]]) { s.rect(x, base - 10, 3, 5, c); s.rect(x + 2, base - 10, 1, 5, SKIN[2]); s.rect(x - 1, base - 5, 5, 2, 0xffffff); s.rect(x - 1, base - 4, 5, 1, 0xb4c0e0); }
  // arms, up to the tray
  for (const d of [-1, 1]) {
    const c = SKIN[d < 0 ? 0 : 1];
    s.line(cx + d * 8, base - 18, cx + d * 12, base - 22, c, 2); s.rect(cx + d * 12 - (d < 0 ? 1 : 0), base - 30, 2, 9, c); s.rect(cx + d * 12 + (d < 0 ? 0 : 1), base - 30, 1, 9, SKIN[2]);
    s.rect(cx + d * 12 - 2 + (d < 0 ? 0 : 1), base - 33, 4, 4, 0xffffff); s.rect(cx + d * 12 + (d < 0 ? 1 : 2), base - 32, 1, 3, 0xb4c0e0);
  }
  // the body: an egg, glossy, lit from the top left
  for (let y = -11; y <= 9; y++) {
    const n = 9.4 * Math.sqrt(Math.max(0, 1 - (y / (y < 0 ? 11.4 : 9.6)) ** 2));
    for (let x = Math.round(-n); x <= n; x++) s.set(cx + x, base - 19 + y, pick(YELLOW, clamp(0.32 + x / 21 + y / 34 + (x > n - 2 ? 0.2 : 0))));
  }
  s.rect(cx - 6, base - 25, 1, 3, YELLOW[0]);
  // brows, sleepy eyes, one-sided grin
  for (const x of [cx - 5, cx + 1]) { s.rect(x, base - 28, 4, 1, INK); s.rect(x, base - 26, 5, 1, YELLOW[4]); s.rect(x, base - 25, 5, 3, 0xffffff); s.rect(x + 1, base - 22, 3, 1, 0xd8e4fa); s.rect(x + 2, base - 25, 2, 2, INK); }
  s.set(cx - 6, base - 20, INK); s.rect(cx - 5, base - 19, 2, 1, INK); s.rect(cx - 3, base - 18, 8, 1, INK); s.rect(cx + 5, base - 19, 1, 1, INK); s.rect(cx + 6, base - 20, 1, 1, INK); s.rect(cx - 1, base - 17, 5, 1, INK); s.rect(cx + 1, base - 17, 3, 1, 0xe85f96);
  LITTLE_M.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') s.set(cx - 2 + i, base - 15 + j, 0xffffff); }));
  // the tray, wider at the top, with the name on it and fresh snow in it
  const top = base - 41;
  for (let y = 0; y < 9; y++) { const n = 17 - (y >> 2); s.rect(cx - n, top + y, n * 2 + 1, 1, (x) => (y === 0 ? YELLOW[0] : y === 8 ? YELLOW[4] : YELLOW[x > cx + 11 ? 3 : x > cx - 14 ? 2 : 1])); }
  LOGO.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') s.set(cx - 10 + i, top + 2 + j, 0x5b2f2c); }));
  snowCap(s, cx - 18, cx + 19, top - 2, 2, 33);
  // the others
  for (const [x, c, d] of [[-17, 0x33a05a, 0x1f6c42], [15, 0xd0413c, 0x96283a], [20, 0x4674b8, 0x2a4f92]]) { s.rect(cx + x - 1, base - 4, 3, 5, c); s.rect(cx + x - 2, base - 3, 5, 3, c); s.rect(cx + x - 1, base, 3, 1, d); s.set(cx + x + 2, base - 1, d); s.set(cx + x - 1, base - 3, 0xffffff); }
  snowCap(s, 1, 45, base + 2, 3, 35);
  return { ...done(s, base, undefined, [{ x: 0, y: -22, r: 30 }]), ox: cx };
}

function stall(a: number, seed: number): Sprite {
  const s = new Surface(74, 70), g = new Surface(74, 70), base = 64, top = base - STALL_UP;
  s.rect(10, top + 12, 54, 26, (x, y) => mix(planks(WOOD, seed, 5)(x, y), 0x1d1a38, 0.45));
  s.rect(9, top + 8, 3, STALL_UP - 8, planks(OAK, seed, 3)); s.rect(62, top + 8, 3, STALL_UP - 8, planks(OAK, seed, 3));
  s.rect(6, base - 19, 62, 4, OAK[4]); s.rect(6, base - 15, 62, 1, OAK[0]); s.rect(8, base - 14, 58, 14, planks(OAK, seed, 7));
  // baskets of bread, fruit and wrapped gifts
  for (let k = 0; k < 4; k++) {
    const x = 11 + k * 14, pal = [[0xe8b04c, 0xb97434], [0xc7463c, 0x8f2d35], [0x7f9440, 0x4f6a34], [0xf0d39b, 0xc89459]][(k + seed) % 4];
    s.rect(x, base - 23, 11, 4, planks(OAK, k, 2, false));
    for (let i = 0; i < 4; i++) { s.rect(x + i * 3, base - 26 + (i & 1), 3, 3, pal[0]); s.set(x + i * 3 + 2, base - 24 + (i & 1), pal[1]); }
  }
  s.rect(36, top + 14, 1, 4, IRON); s.rect(34, top + 18, 5, 6, 0xf6c667); g.rect(34, top + 18, 5, 6, 0xffe59a);
  for (let y = 0; y < 15; y++) {
    const w = 29 + y * 0.35;
    for (let x = Math.round(-w); x <= w; x++) {
      const band = Math.floor((x / w) * 4.5 + 10) & 1, scallop = y > 11 && Math.abs((((x + 60) % 8) - 3.5)) > 16 - y;
      if (!scallop) s.set(37 + x, top + y, mix(band ? a : 0xf3ead8, 0x2a2140, y > 10 ? 0.28 : y / 45));
    }
  }
  snowCap(s, 6, 69, top + 3, 8, seed); icicles(s, 9, 66, () => top + 13, 4, seed);
  snowCap(s, 2, 22, base + 2, 5, seed + 1); snowCap(s, 48, 73, base + 2, 6, seed + 2);
  return done(s, base, g, [{ x: 0, y: -25, r: 54 }]);
}

export const PROP_ART: Record<PropKind, (seed: number) => Sprite> = {
  ...CUBA_PROPS,
  barrel, lamp, well, fence, snowman, fountain, bigTree, tower, woodpile, sign, beaverton, beaver, icefall, crystal, rock, bare,
  bush: (n) => bush(n, [0x8ea6da, 0x6c83bd, 0x4f6a8c, 0x35506a, 0x263a52], 0.3),
  shrub: (n) => bush(n, LEAVES.autumn, -0.04),
  pine: (n) => pine(78 + Math.round(hash(n, 7) * 22), n),
  pineTall: (n) => pine(118 + Math.round(hash(n, 7) * 34), n),
  squatRed: () => squatter([0xd8604c, 0xc7463c, 0x8f2d35], 0x33725f, true, false), squatBlue: () => squatter([0x4674b8, 0x315899, 0x26427a], 0xdb8a33, false, true),
  massCottage, finish: finishArch, statue, lanternGate, lanternTree, beacon, snowLight, rack,
  stallRed: () => stall(0xc7463c, 1), stallGreen: () => stall(0x3b8068, 2), stallBlue: () => stall(0x3b64a8, 3),
};

/** Platforms. All get a full outline, which marks what can be stood on. Roofs and awnings only add a lip of snow to the scenery. The landing line is `top` pixels down the image. */
export function platformArt(kind: PlatformKind, w: number, seed: number, up: number): { img: HTMLCanvasElement; glow?: HTMLCanvasElement; ox: number; top: number } {
  const own = isTropical() && cubaPlatform(kind, w, seed, up);
  if (own) return own;
  if (kind === 'lantern') return lanternDeck(w, seed);
  if (kind === 'crates') { const c = crates(w); c.outline(OUTLINE); return { img: c.toCanvas(), ox: 3, top: 5 }; }
  if (kind === 'roof' || kind === 'awning') {
    const lip = new Surface(w + 12, 20);
    snowCap(lip, 3, w + 9, 13, 6, seed);
    lip.outline(OUTLINE);
    return { img: lip.toCanvas(), ox: 6, top: 9 };
  }
  const s = new Surface(w + 12, Math.max(52, up + 14)), top = 12, foot = top + up;
  if (kind === 'pillar') {
    // a stone stack standing in a pit, lost in the dark further down
    const rock = stone(COOL_STONE, seed, 8, 13), cx = 6 + w / 2;
    for (let y = top; y < foot; y++) {
      const half = y < top + 8 ? w / 2 : w * 0.36 + hash(y >> 3, 0, seed) * 3;
      for (let x = Math.round(cx - half); x < cx + half; x++) s.set(x, y, mix(rock(x, y), 0x1c1636, Math.round(clamp((y - top) / up * 0.95 + (x > cx + half - 5 ? 0.18 : 0)) * 7) / 7));
    }
    icicles(s, 8, w + 4, () => top + 8, 8, seed);
  } else if (kind === 'ledge') {
    // a pillar of ice, waisted in the middle
    const cx = 6 + w / 2;
    for (let y = top + 6; y < foot; y++) {
      const v = (y - top) / up, half = w * (0.13 + 0.2 * Math.abs(v - 0.55) ** 1.4 * 2) + (noise(y / 6, 0, seed) - 0.5) * 3;
      for (let x = Math.round(cx - half); x <= cx + half; x++) s.set(x, y, pick(ICE, 0.12 + ((x - cx) / half + 1) * 0.3 + (noise(x / 2.2, y / 22, seed) - 0.5) * 0.7));
    }
    snowCap(s, cx - w * 0.32, cx + w * 0.32, foot, 6, seed + 1);
    for (let x = 0; x < w + 4; x++) {
      const e = Math.min(x, w + 3 - x), d = 6 + clamp(e / 12) * 7 + noise(x / 5, 0, seed) * 7;
      for (let y = 0; y < d; y++) s.set(4 + x, top + y, pick(ICE, 0.1 + (y / d) * 0.6 + (noise(x / 3, y / 5, seed) - 0.5) * 0.4));
    }
    icicles(s, 7, w + 5, (x) => top + 8 + noise((x - 4) / 5, 0, seed) * 6, 18, seed);
  } else {
    const hung = kind === 'bridge' || kind === 'balcony', deep = hung ? 7 : 6;
    if (hung) {
      for (let x = 20; x < w; x += 58) { s.rect(x + 3, top + 4, 5, 15, planks(OAK, x, 3)); s.line(x + 5, top + 17, x + 18, top + 6, OAK[1], 2); s.line(x + 5, top + 17, x - 8, top + 6, OAK[1], 2); }
    } else for (const x of [13, w - 2]) {
      s.rect(x - 2, top + 4, 4, up - 4, planks(WOOD, x, 4));
      s.line(x, top + 16, x + (x < 20 ? 10 : -10), top + 6, OAK[1], 2);
      snowCap(s, x - 6, x + 6, foot, 4, x);
    }
    s.rect(6, top, w, deep, planks(OAK, seed, 9)); s.rect(6, top + deep, w, 1, OUTLINE); s.rect(6, top + deep - 2, w, 1, OAK[1]);
    icicles(s, 8, w + 4, () => top + deep, 6, seed);
  }
  snowCap(s, 3, w + 9, top + 1, 5, seed);
  s.outline(OUTLINE);
  return { img: s.toCanvas(), ox: 6, top: top - 3 };
}

/** One dab of chimney smoke; it fades as it climbs. */
export function smokeDabs() {
  return [4, 6, 8, 10, 12].map((r, i) => {
    const s = new Surface(r * 2 + 8, r * 2 + 8);
    puff(s, [[r + 4, r + 4, r]], [0xffffff, 0xdff1fb, 0xb9dff2, 0x9dcbe8], i, 0.5, Math.round(lerp(225, 70, i / 4)));
    return s.toCanvas();
  });
}

/** A copy of a platform's picture with cracks in it. Level 1 or 2; level 2 keeps the first cracks and adds more. */
export function crack(img: HTMLCanvasElement, level: number, seed: number) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const dot = (x: number, y: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  for (let k = 0; k < level * 3; k++) {
    let x = 8 + ((k * 0.37 + hash(k, 0, seed) * 0.2) % 1) * (img.width - 16);
    const deep = 14 + hash(k, 1, seed) * (level > 1 ? 34 : 16);
    for (let y = 5; y < deep; y++) {
      x += Math.round((hash(k, y >> 1, seed + 2) - 0.5) * 3);
      dot(x + 1, y, '#f1f6ff'); dot(x, y, '#2a2140');
      if (level > 1 && k % 2 === 0) dot(x - 1, y, '#2a2140');
    }
  }
  return c;
}

import type { Sprite } from './buildings.ts';
import { drawText } from '../tools/font.ts';
import { COOL_STONE, DOORS, OAK, OUTLINE, SNOW, WARM_STONE, WOOD, icicles, planks, snowCap, stone } from '../tools/materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick } from '../tools/surface.ts';

// Everything on Lantern Hill: the gate, the lantern tree, the beacon, and lanterns of every size.

/** Painted paper, light to dark. */
export const PAPER = [
  [0xffb08a, 0xf07c5c, 0xd0413c, 0x96283a], [0xfff0b0, 0xffd257, 0xf0a048, 0xb9642c], [0xc8f0c0, 0x7cc89a, 0x3b8068, 0x27594f],
  [0xe0c8ff, 0xa88ae0, 0x6a5ab8, 0x482878], [0xbfe8ff, 0x6fb4e8, 0x3b64a8, 0x26427a],
] as const;
const IRON = 0x33304a, BARK = [0x3b2c40, 0x523c48, 0x6d5054, 0x86665e], FLAME = 0xffe59a;

/** A round paper lantern, its top at y, ribbed, with dark rims and a tassel. */
export function paper(s: Surface, glow: Surface | null, cx: number, y: number, w: number, h: number, colour: number) {
  const pal = PAPER[colour % PAPER.length];
  for (let j = 0; j < h; j++) {
    const v = ((j + 0.5) / h) * 2 - 1, n = Math.round((w / 2) * Math.sqrt(Math.max(0.2, 1 - v * v * 0.8)));
    for (let x = -n; x <= n; x++) {
      const lit = 0.4 + (x / (w / 2)) * 0.32 + v * 0.18 + (h > 9 && j % 4 === 3 ? 0.16 : 0);
      s.set(cx + x, y + j, pick(pal, lit)); glow?.set(cx + x, y + j, mix(pal[1], FLAME, clamp(0.6 - Math.hypot(x / w, v / 2) * 1.1)));
    }
  }
  const rim = Math.max(1, Math.round(w * 0.24));
  s.rect(cx - rim, y - 1, rim * 2 + 1, 1, IRON); s.rect(cx - rim, y + h, rim * 2 + 1, 1, IRON);
  if (h > 7) s.rect(cx, y + h + 1, 1, 3, pal[1]);
}

/** Little ones for the ropes, one of each colour. */
export function littleLanterns() {
  return PAPER.map((_, k) => { const s = new Surface(9, 14), glow = new Surface(9, 14); s.rect(4, 0, 1, 3, IRON); paper(s, glow, 4, 3, 7, 7, k); return { img: s.toCanvas(), glow: glow.toCanvas() }; });
}
/** The same again, small and far away, for the sky. */
export function skyLantern(colour: number) {
  const s = new Surface(7, 9), pal = PAPER[colour];
  s.rect(1, 0, 5, 1, pal[1]); s.rect(0, 1, 7, 5, pal[1]); s.rect(0, 1, 2, 5, pal[0]); s.rect(5, 1, 2, 5, pal[2]); s.rect(1, 6, 5, 2, 0xffd257); s.rect(2, 6, 3, 2, 0xfff3c4); s.rect(2, 8, 3, 1, 0xf0a048);
  return s.toCanvas();
}

/** One big enough to stand on. Its landing line is 9 pixels down, and the rope is drawn by scene.ts. */
export function lanternDeck(w: number, seed: number) {
  const s = new Surface(w + 12, 52), glow = new Surface(w + 12, 52), cx = 6 + (w >> 1), pal = PAPER[Math.floor(hash(seed, 7) * PAPER.length)], half = w / 2;
  for (let j = 0; j < 23; j++) {
    const v = (j / 22) * 2 - 1, n = Math.round(half * (0.74 + 0.24 * Math.sqrt(Math.max(0, 1 - v * v))));
    for (let x = -n; x <= n; x++) {
      const rib = j % 5 === 4 ? 0.2 : 0;
      s.set(cx + x, 14 + j, pick(pal, 0.36 + (x / half) * 0.34 + v * 0.14 + rib)); glow.set(cx + x, 14 + j, mix(Math.abs(x / half) > 0.7 ? mix(pal[1], pal[2], 0.6) : pal[1], FLAME, clamp(0.62 - Math.hypot(x / half, v) * 0.6 - rib * 1.2)));
    }
  }
  // a painted snowflake
  for (const t of [s, glow]) { t.rect(cx - 4, 25, 9, 1, SNOW[0]); t.rect(cx, 21, 1, 9, SNOW[0]); for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]]) t.set(cx + a, 25 + b, SNOW[0]); }
  s.rect(6, 11, w, 4, planks(OAK, seed, 7)); s.rect(6, 14, w, 1, OAK[0]);
  s.rect(cx - half * 0.6, 37, half * 1.2 + 1, 3, OAK[1]); s.rect(cx - half * 0.6, 37, half * 1.2 + 1, 1, OAK[3]);
  s.rect(cx - 1, 40, 3, 4, pal[1]); s.rect(cx, 44, 1, 3, pal[2]);
  icicles(s, 8, w + 4, () => 15, 5, seed); snowCap(s, 3, w + 9, 13, 5, seed);
  s.outline(OUTLINE);
  return { img: s.toCanvas(), glow: glow.toCanvas(), ox: 6, top: 9 };
}

const done = (s: Surface, base: number, glow: Surface, lights: Sprite['lights']): Sprite => ({ img: s.toCanvas(), glow: glow.toCanvas(), ox: s.w >> 1, oy: base, lights });

/** The way in: stone posts, red beams that turn up at the ends, and the hill's name. */
export function lanternGate(): Sprite {
  const s = new Surface(156, 128), g = new Surface(156, 128), base = 122, cx = 78, red = [0x6d2a28, 0x96283a, 0xc7463c, 0xea6350];
  for (const x of [cx - 47, cx + 36]) {
    s.rect(x, base - 84, 11, 84, (i, j) => mix(stone(WARM_STONE, 41, 7, 9)(i, j), 0x272a4c, i > x + 7 ? 0.4 : 0));
    s.rect(x - 3, base - 12, 17, 12, stone(COOL_STONE, 42, 6, 9)); snowCap(s, x - 5, x + 16, base - 12, 4, x); snowCap(s, x - 7, x + 18, base + 2, 5, x + 1);
  }
  const beam = (y: number, half: number, thick: number, lift: number) => {
    const at = (x: number) => y - Math.round(Math.max(0, Math.abs(x - cx) / half - 0.45) ** 2 * lift);
    for (let x = cx - half; x <= cx + half; x++) for (let j = 0; j < thick; j++) s.set(x, at(x) + j, j === thick - 1 ? red[0] : pick(red, (j === 0 ? 0.85 : 0.55) - (x > cx ? 0.12 : 0) + (noise(x / 8, j, 5) - 0.5) * 0.25));
    snowCap(s, cx - half - 2, cx + half + 3, at, 6, 43 + y); icicles(s, cx - half, cx + half, (x) => at(x) + thick, 5, 44 + y);
  };
  beam(base - 75, 58, 5, 0); beam(base - 97, 72, 7, 26);
  s.rect(cx - 41, base - 92, 83, 15, planks(WOOD, 12, 7, false)); s.rect(cx - 41, base - 92, 83, 1, OAK[4]); s.rect(cx - 41, base - 78, 83, 1, OAK[1]); s.rect(cx - 41, base - 92, 1, 15, OAK[4]); s.rect(cx + 41, base - 92, 1, 15, OAK[1]);
  for (const [x, k] of [[cx - 24, 1], [cx + 24, 0]]) { s.rect(x, base - 70, 1, 5, IRON); paper(s, g, x, base - 65, 17, 17, k); }
  const sprite = done(s, base, g, [{ x: -24, y: -57, r: 46 }, { x: 24, y: -57, r: 46 }]);
  for (const c of [sprite.img, sprite.glow!]) drawText(c.getContext('2d')!, 'Lantern Hill', cx + 0.5, base - 88, 1, '#ffe9b0');
  return sprite;
}

/** The oldest tree on the hill. Everyone who gets this far hangs a lantern in it. */
export function lanternTree(): Sprite {
  const s = new Surface(230, 196), g = new Surface(230, 196), base = 189, cx = 115, spots: [number, number][] = [];
  const bark = (x: number, y: number) => pick(BARK, 0.25 + noise(x / 2.2, y / 7, 61) * 0.6 - (x - cx) / 160);
  for (let y = base - 66; y < base; y++) {
    const t = (y - base + 66) / 66, l = cx - 9 - t ** 5 * 13 + noise(y / 9, 0, 62) * 3, r = cx + 9 + t ** 5 * 15 - noise(y / 7, 1, 62) * 3;
    for (let x = Math.round(l); x < r; x++) s.set(x, y, mix(bark(x, y), 0x1c1636, clamp((x - cx) / 26)));
  }
  const grow = (x: number, y: number, a: number, len: number, t: number, id: number) => {
    const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len * 0.86;
    s.line(x, y, x1, y1, bark, t);
    if (y1 < base - 72 && t < 6) spots.push([Math.round(x1), Math.round(y1)]);
    if (len < 8) return;
    const n = t > 3 ? 3 : 2;
    for (let i = 0; i < n; i++) grow(x1, y1, a + (i - (n - 1) / 2) * 0.62 + (hash(id, i, 63) - 0.5) * 0.45 + (Math.abs(a + Math.PI / 2) > 1.1 ? Math.sign(-Math.PI / 2 - a) * 0.22 : 0), len * (0.64 + hash(id, i, 64) * 0.12), Math.max(1, t - 2), id * 3 + i + 1);
  };
  [-2.85, -2.25, -1.62, -0.98, -0.32].forEach((a, i) => grow(cx + (i - 2) * 3, base - 62, a, i === 2 ? 38 : 44, 7, 7 + i * 11));
  for (let x = 0; x < s.w; x++) for (let y = 2; y < base - 60; y++) if (s.filled(x, y) && !s.filled(x, y - 1) && hash(x >> 1, y >> 2, 65) > 0.25) { s.set(x, y - 1, SNOW[0]); s.set(x, y, SNOW[2]); y += 2; }
  // lanterns, no two too close
  const hung: [number, number][] = [], lights: Sprite['lights'] = [];
  for (const [x, y] of spots.sort((a, b) => hash(a[0], a[1], 66) - hash(b[0], b[1], 66))) {
    const cord = 3 + Math.floor(hash(x, y, 67) * 11), big = hash(x, y, 68) > 0.6, top = y + cord;
    if (x < 10 || x > 219 || hung.length > 25 || hung.some(([a, b]) => Math.abs(a - x) < 15 && Math.abs(b - top) < 19)) continue;
    s.rect(x, y, 1, cord, IRON); paper(s, g, x, top, big ? 11 : 7, big ? 11 : 8, hung.length); hung.push([x, top]);
    if (hung.length % 3 === 0) lights.push({ x: x - cx, y: top + 5 - base, r: 40 });
  }
  // a red ribbon round the trunk
  s.rect(cx - 9, base - 38, 18, 4, (x) => (x > cx + 3 ? 0x96283a : 0xd0413c)); s.rect(cx - 6, base - 34, 3, 8, 0xd0413c); s.rect(cx - 2, base - 34, 3, 6, 0x96283a);
  snowCap(s, cx - 36, cx + 38, base + 2, 7, 69);
  return done(s, base, g, lights);
}

/** How far above the road the beacon's light is. */
export const BEACON_LIGHT = 122;
/** The beacon: a round stone tower whose light turns above the whole hill. */
export function beacon(): Sprite {
  const s = new Surface(92, 182), g = new Surface(92, 182), base = 176, cx = 46, rock = stone(WARM_STONE, 51, 7, 12), top = base - 109;
  for (let y = top; y < base; y++) {
    const t = (y - top) / (base - top), n = Math.round(lerp(16, 23, t ** 1.4));
    // the stones get narrower towards both sides, so it looks round
    for (let x = -n; x <= n; x++) { const u = x / n; s.set(cx + x, y, mix(rock(Math.round(Math.asin(u) * n * 1.1) + 60, y), 0x272a4c, Math.round(clamp(u * 0.5 + 0.06 + (y < top + 9 ? 0.3 : 0)) * 8) / 8)); }
  }
  for (const y of [base - 46, base - 80]) { const n = y > base - 60 ? 21 : 19; s.rect(cx - n, y, n * 2 + 1, 4, planks(OAK, y, 6)); s.rect(cx - n, y + 3, n * 2 + 1, 1, OAK[0]); snowCap(s, cx - n - 2, cx + n + 3, y, 3, y); }
  for (const [x, y] of [[-6, base - 71], [5, base - 100]]) for (let j = 0; j < 15; j++) for (let i = -4; i <= 4; i++) {
    if (j < 4 && Math.hypot(i, j - 4) > 4.5) continue;
    const bar = Math.abs(i) === 4 || j === 14 || i === 0 || j === 7; s.set(cx + x + i, y + j, bar ? WOOD[1] : pick([0x2c4a86, 0x3b64a8, 0x5486c9], noise(i / 3 + 9, j / 5, y))); if (!bar) g.set(cx + x + i, y + j, 0xffcf6b);
  }
  // door
  for (let y = -27; y < 0; y++) for (let x = -10; x <= 10; x++) { const d = y < -17 ? Math.hypot(x, y + 17) : Math.abs(x); if (d < 10.4) s.set(cx + x, base + y, d > 7.4 ? stone(WARM_STONE, 53, 5, 6)(x + 30, y + 60) : d > 6.4 ? DOORS.red[0] : planks(DOORS.red, 54, 4)(x + 30, y)); }
  s.rect(cx + 3, base - 12, 2, 2, 0xe0b45a); snowCap(s, cx - 10, cx + 11, (x) => base - 17 - Math.sqrt(Math.max(0, 108 - (x - cx) ** 2)) + 1, 4, 55);
  // the lamp room: glass all round, and one great flame
  const room = top - 28;
  s.rect(cx - 18, top - 3, 37, 5, OAK[1]); s.rect(cx - 18, top - 3, 37, 1, OAK[4]);
  for (let y = room; y < top - 3; y++) for (let x = -14; x <= 14; x++) {
    const post = Math.abs(x) === 14 || Math.abs(x) === 7, d = Math.hypot(x / 1.1, y - (base - BEACON_LIGHT)), c = pick([0xffffff, 0xfff3c4, 0xffe08f, 0xf6c667, 0xf0a048], d / 15);
    s.set(cx + x, y, post ? IRON : c); if (!post) g.set(cx + x, y, pick([0xffffff, 0xfff3c4, 0xffe59a, 0xffcf6b], d / 15));
  }
  for (let y = room - 22; y < room; y++) { const n = 2 + ((y - room + 22) / 22) ** 1.1 * 19; for (let x = Math.round(-n); x <= n; x++) s.set(cx + x, y, y > room - 3 ? WOOD[0] : pick([SNOW[0], SNOW[0], SNOW[1], SNOW[2], SNOW[3], SNOW[4]], fbm((x + 40) / 8, y / 4, 56) * 0.6 + (x / n) * 0.33 - 0.02)); }
  icicles(s, cx - 20, cx + 21, () => room, 7, 57); s.rect(cx, room - 31, 1, 10, 0xe0b45a); s.rect(cx - 3, room - 28, 7, 1, 0xe0b45a); s.rect(cx - 1, room - 32, 3, 3, 0xffd257);
  snowCap(s, cx - 34, cx - 12, base + 2, 6, 58); snowCap(s, cx + 12, cx + 36, base + 2, 6, 59);
  return done(s, base, g, [{ x: 0, y: -BEACON_LIGHT, r: 78 }, { x: -6, y: -64, r: 30 }, { x: 5, y: -93, r: 30 }]);
}

/** A little heap of snowballs with a candle inside. */
export function snowLight(seed: number): Sprite {
  const s = new Surface(30, 28), g = new Surface(30, 28), base = 24;
  const ball = (cx: number, cy: number, r: number) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) < r + 0.4) { s.set(cx + x, cy + y, pick([SNOW[0], SNOW[1], SNOW[2], SNOW[3], SNOW[4]], 0.3 + (x + y) / (r * 3.4))); g.set(cx + x, cy + y, mix(0xffcf6b, 0x8a5a78, clamp(Math.hypot(cx + x - 15, cy + y - 15) / 14)), 150); } };
  s.rect(9, 9, 12, 13, 0xffcf6b); g.rect(9, 9, 12, 13, 0xfff3c4);
  for (const x of [6, 12, 18, 24]) ball(x, base - 3, 3); for (const x of [9, 21]) ball(x, base - 8, 3); ball(12, base - 13, 2); ball(18, base - 13, 2); ball(15, base - 17, 2);
  s.rect(14, base - 10, 3, 5, 0xfff3c4); s.rect(15, base - 12, 1, 2, 0xf0a048);
  snowCap(s, 1, 29, base + 2, 3, seed);
  return done(s, base, g, [{ x: 0, y: -8, r: 28 }]);
}

/** Fresh lanterns drying outside the maker's. */
export function rack(): Sprite {
  const s = new Surface(46, 50), g = new Surface(46, 50), base = 45;
  for (const x of [5, 37]) { s.rect(x, 10, 3, base - 10, planks(OAK, x, 3)); snowCap(s, x - 3, x + 6, base + 1, 3, x); }
  for (const y of [11, 28]) s.rect(3, y, 40, 2, OAK[3]);
  [[13, 14, 3], [23, 14, 1], [33, 14, 2], [14, 31, 0], [24, 31, 4], [33, 31, 1]].forEach(([x, y, k]) => { s.rect(x, y - 1, 1, 2, IRON); paper(s, g, x, y + 1, 7, 7, k); });
  snowCap(s, 1, 45, 11, 4, 71);
  return done(s, base, g, [{ x: 0, y: -24, r: 34 }]);
}

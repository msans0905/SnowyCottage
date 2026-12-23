import { buildingWidth, storey, type BuildingSpec } from '../../maps/buildings.ts';
import { drawText } from '../tools/font.ts';
import { paper } from './lanterns.ts';
import { GOOD_COLOURS, goodIcon, stamp } from '../effects/goods.ts';
import { CLAY, COOL_STONE, DOORS, LEAVES, OAK, OUTLINE, SNOW, WARM_STONE, WOOD, icicles, isTropical, logs, planks, plaster, puff, snowCap, stone, type Circle } from '../tools/materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick, type Shade } from '../tools/surface.ts';

export interface Sprite {
  img: HTMLCanvasElement;
  /** Pixels that glow after dark, drawn over the night tint. */
  glow?: HTMLCanvasElement;
  /** Where the sprite's anchor (left edge or centre, on the ground) sits in the image. */
  ox: number;
  oy: number;
  /** Light pools, relative to the anchor. */
  lights: { x: number; y: number; r: number }[];
  smoke?: { x: number; y: number };
}

const PAD = 18, TOP = 40, BELOW = 8;
/** Blocks of ice, for the shop built of them. */
const ICE_BLOCKS = [0x6fb2dc, 0x8cc8e8, 0xa8dbf2, 0xc4ebfa, 0xe2f7ff];
const LIT = [0xffb347, 0xffcf6b, 0xffe59a, 0xfff3c4];

export interface Paint { s: Surface; glow: Surface; lights: Sprite['lights'] }

export function pane(p: Paint, x: number, y: number, seed: number) {
  p.s.set(x, y, pick([0x2c4a86, 0x3b64a8, 0x5486c9, 0x86b6e6], 0.2 + fbm(x / 4 + y / 5, y / 6, seed) * 0.9));
  p.glow.set(x, y, pick(LIT, 0.1 + fbm(x / 5, y / 5, seed) * 0.95));
}

/** Framed window. arch rounds the top. */
function windowAt(p: Paint, x: number, y: number, w: number, h: number, seed: number, opt: { arch?: boolean; box?: boolean; shutters?: boolean } = {}) {
  const { s } = p, frame = planks(WOOD, seed, 4);
  const r = w / 2 + 2;
  if (opt.shutters) for (const sx of [x - 8, x + w + 3]) {
    s.rect(sx, y - 1, 5, h + 2, planks(OAK, seed, 3));
    s.rect(sx, y + 2, 5, 1, OAK[0]); s.rect(sx, y + h - 3, 5, 1, OAK[0]);
  }
  for (let j = -3; j < h + 2; j++) for (let i = -3; i < w + 3; i++) {
    if (opt.arch && j < r - 2 && Math.hypot(i - (w - 1) / 2, j - (r - 2)) > r + 1) continue;
    const inside = i >= 0 && i < w && j >= 0 && j < h && !(opt.arch && j < w / 2 && Math.hypot(i - (w - 1) / 2, j - w / 2) > w / 2 + 0.3);
    const bar = i === Math.floor(w / 2) || j === Math.floor(h * 0.5);
    if (inside && !bar) pane(p, x + i, y + j, seed);
    else s.set(x + i, y + j, inside ? WOOD[2] : i === -3 || j === -3 ? OAK[3] : i === w + 2 ? WOOD[0] : frame(x + i, y + j));
  }
  s.rect(x - 5, y + h + 2, w + 10, 3, OAK[2]); s.rect(x - 5, y + h + 4, w + 10, 1, WOOD[0]);
  if (opt.box) {
    s.rect(x - 4, y + h + 5, w + 8, 6, planks(OAK, seed, 4, false));
    for (let i = -4; i < w + 4; i++) if (hash(i, 2, seed) > 0.35) {
      const c = pick([0xc7463c, 0x7f9440, 0x56763c, 0x365536], hash(i, 3, seed));
      s.rect(x + i, y + h + 3 - Math.floor(hash(i, 4, seed) * 3), 1, 3, c);
    }
  }
  snowCap(s, x - 5, x + w + 5, y + h + 3, 3, seed + 1);
  snowCap(s, x - 5, x + w + 5, y - (opt.arch ? 3 : 2), 5, seed + 2);
  p.lights.push({ x: x + w / 2, y: y + h / 2, r: 34 });
}

function doorAt(p: Paint, x: number, base: number, w: number, h: number, pal: readonly number[], seed: number) {
  const { s } = p, surround = stone(WARM_STONE, seed, 5, 7), wood = planks(pal, seed, 4);
  const cx = x + (w - 1) / 2, spring = base - h + w / 2;
  for (let y = base - h - 6; y < base; y++) for (let i = x - 6; i < x + w + 6; i++) {
    const d = y < spring ? Math.hypot(i - cx, y - spring) : Math.abs(i - cx);
    if (d > w / 2 + 5) continue;
    s.set(i, y, d > w / 2 + 0.2 ? surround(i, y) : d > w / 2 - 1 ? pal[0] : wood(i, y));
  }
  // small lit window, iron straps, handle
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (i !== 2 && j !== 2) pane(p, Math.round(cx) - 2 + i, Math.round(spring) - 2 + j, seed);
  s.rect(x + 1, base - h * 0.45, w * 0.55, 1, 0x33304a); s.rect(x + 1, base - 6, w * 0.55, 1, 0x33304a);
  s.rect(x + w - 5, base - h * 0.42, 2, 3, 0xe0b45a);
  // steps
  s.rect(x - 7, base - 2, w + 14, 3, stone(WARM_STONE, seed + 3, 4, 8));
  s.rect(x - 10, base + 1, w + 20, 4, stone(WARM_STONE, seed + 4, 5, 9));
  snowCap(s, x - 7, x - 1, base - 1, 2, seed); snowCap(s, x + w + 1, x + w + 10, base + 2, 2, seed + 1);
  snowCap(s, x - 7, x + w + 7, (i) => spring - Math.sqrt(Math.max(0, (w / 2 + 5) ** 2 - (i - cx) ** 2)) + 2, 5, seed + 6);
  // lantern
  const lx = x + w + 9, ly = Math.round(spring) + 1;
  s.rect(lx - 2, ly - 4, 5, 1, 0x33304a); s.rect(lx - 1, ly - 3, 3, 5, 0xe8b04c); s.rect(lx - 2, ly + 2, 5, 1, 0x33304a);
  p.glow.rect(lx - 1, ly - 3, 3, 5, LIT[2]);
  p.lights.push({ x: lx, y: ly, r: 42 });
}

/** A roof side of rounded clay tiles, in Cuba. */
function claySlope(s: Surface, left: (t: number) => number, right: (t: number) => number, y0: number, y1: number, seed: number) {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / (y1 - y0), l = left(t), r = right(t), row = Math.floor((y - y0) / 6), v = (y - y0) % 6;
    for (let x = Math.round(l); x < r; x++) {
      const u = (((x - Math.round(l) + row * 3) % 7) + 7) % 7;
      s.set(x, y, v === 5 ? CLAY[0] : pick(CLAY, 0.62 - Math.abs(u - 2) * 0.14 + (v < 2 ? 0.12 : 0) + (hash(Math.floor((x - l + row * 3) / 7), row, seed) - 0.5) * 0.3 - ((x - l) / (r - l)) * 0.12));
    }
  }
}

/** A roof side covered in deep snow, with shadow folds running down the slope. */
function snowSlope(s: Surface, left: (t: number) => number, right: (t: number) => number, y0: number, y1: number, seed: number) {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / (y1 - y0), l = left(t) - noise(y / 5, 1, seed) * 3, r = right(t) + noise(y / 4, 2, seed) * 5;
    for (let x = Math.round(l); x < r; x++) {
      const u = (x - l) / (r - l);
      const folds = fbm((x + y * 0.5) / 15, (y - x * 0.05) / 4.6, seed);
      const shade = 0.03 + folds * 0.62 + u * 0.17 + t * 0.16 - 0.17 + (r - x < 4 ? 0.22 : 0);
      s.set(x, y, pick([SNOW[0], SNOW[0], SNOW[1], SNOW[2], SNOW[3], SNOW[4]], shade));
    }
  }
}

/** Everything that turns a house into a shop: an open counter upstairs, a glowing sign, a poster, an awning and a garden. */
function shopFront(p: Paint, b: BuildingSpec, apex: number, eave: number, ledge: number, base: number, x1: number) {
  const street = !b.counter, floor2 = street ? base : ledge;
  const { s, glow } = p, good = b.sells!, [lit, bright, mid, deep] = GOOD_COLOURS[good], { seed } = b;
  const shine = (icon: Surface, x: number, y: number) => { stamp(s, icon, x, y); stamp(glow, icon, x, y); };
  // the room upstairs: warm boards, shelves of bottles, a lamp
  const l = apex - 25, w = 50, top = eave + 7, room = planks(WOOD, seed, 6, false);
  s.rect(l - 3, top - 2, w + 6, floor2 - top + 2, planks(OAK, seed, 3));
  s.rect(l, top, w, floor2 - top, (x, y) => mix(room(x, y), 0x2a1c3c, 0.42 + Math.abs(x - apex) / 90));
  glow.rect(l, top, w, floor2 - top, (x, y) => mix(0xffb858, 0x7a3a30, clamp(Math.hypot(x - apex, (y - top - 6) * 1.2) / 34)));
  for (const y of [top + 13, top + 23]) for (const x of [l + 1, l + w - 14]) {
    s.rect(x, y, 13, 2, OAK[3]); glow.rect(x, y, 13, 2, OAK[2]);
    for (let i = 0; i < 4; i++) { const h = 3 + Math.floor(hash(i, x + y, seed) * 4), c = [bright, mid, lit, 0xf5bd3f][(i + (y & 3)) % 4]; for (const g of [s, glow]) { g.rect(x + 1 + i * 3, y - h, 2, h, c); g.set(x + 1 + i * 3, y - h, SNOW[0]); } }
  }
  // striped awning over the counter
  for (let x = l - 7; x < l + w + 7; x++) {
    const n = Math.floor((x - l + 7) / 6), long = 8 + ((x - l + 7) % 6 > 0 && (x - l + 7) % 6 < 5 ? 2 : 0);
    for (let j = 0; j < long; j++) s.set(x, top - 4 + j, mix(n & 1 ? SNOW[1] : mid, OUTLINE, j > long - 3 ? 0.3 : 0.05));
  }
  snowCap(s, l - 9, l + w + 9, top - 3, 5, seed + 40);
  // the sign: its picture, big and glowing, where other houses have a window
  const sx = apex, sy = Math.round(eave - b.roof * 0.36);
  for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) {
    const d = Math.hypot(x, y);
    if (d < 14.3) s.set(sx + x, sy + y, d > 12.6 ? OAK[x + y < 0 ? 4 : 1] : d > 11 ? mid : mix(0x241c44, deep, clamp(1 - d / 12) * 0.8));
    if (d < 12.6) glow.set(sx + x, sy + y, d > 11 ? bright : mix(0x241c44, mid, clamp(1 - d / 12)), 200);
  }
  const big = goodIcon(good, 8); shine(big, sx - (big.w >> 1), sy - (big.h >> 1));
  snowCap(s, sx - 11, sx + 12, sy - 11, 4, seed + 41);
  // a poster in the window by the door, unless the counter is there
  if (!street) {
  const small = goodIcon(good, 5), px = apex - 27, py = base - 37;
  s.rect(px - 1, py - 1, 19, 22, WOOD[1]); s.rect(px, py, 17, 20, (x, y) => mix(0xf6ead0, 0xd8b888, noise(x / 4, y / 4, seed) * 0.6)); glow.rect(px, py, 17, 20, 0xf6d8a0);
  s.rect(px + 3, py + 16, 11, 1, WOOD[2]); s.rect(px + 5, py + 18, 7, 1, WOOD[3]); shine(small, px + 8 - (small.w >> 1), py + 7 - (small.h >> 1));
  snowCap(s, px - 3, px + 20, py - 1, 4, seed + 42);
  }
  // the tall one has a floor between the door and the counter
  if (b.counter! > 60) for (const x of [apex - 19, apex + 8]) windowAt(p, x, floor2 + 13, 11, 14, seed + x, {});
  // cloth hanging below the balcony, or either side of the counter
  for (const x of street ? [apex - 38, apex + 29] : [apex - 36, apex + 27]) for (let y = 0; y < 25; y++) for (let i = 0; i < 9; i++) if (y < 20 || Math.abs(i - 4) > y - 21) s.set(x + i, (street ? eave + 9 : floor2 + 7) + y, i === 0 ? bright : i > 6 ? deep : mid);
  if (good === 'snow') {
    // long icicles off the awning's ends, and crystals instead of a garden
    icicles(s, l - 8, l + 4, () => top + 5, 26, seed + 43); icicles(s, l + w - 4, l + w + 8, () => top + 5, 26, seed + 44);
    for (const [x, h, half, lean] of [[x1 + 7, 13, 3, -0.2], [x1 + 16, 21, 4, 0.05], [x1 + 26, 15, 3, 0.25], [x1 + 35, 10, 2, 0.1]]) for (let j = 0; j < h; j++) {
      const n = j > h * 0.65 ? half * (1 - (j - h * 0.65) / (h * 0.35)) : half;
      for (let i = Math.round(-n); i <= n; i++) { const c = i < -n * 0.3 ? lit : i < n * 0.4 ? bright : mid; s.set(x + lean * j + i, base - j, c); glow.set(x + lean * j + i, base - j, c, 150); }
    }
    p.lights.push({ x: sx, y: sy, r: 46 }, { x: apex, y: top + 14, r: 52 });
    return;
  }
  if (good === 'police') {
    // traffic cones instead of a garden
    for (const [x, h] of [[x1 + 7, 11], [x1 + 20, 15], [x1 + 34, 11]]) {
      for (let j = 0; j < h; j++) { const n = Math.round(1 + ((h - j) / h) * 4); for (let i = -n; i <= n; i++) s.set(x + i, base - j, (j > h * 0.35 && j < h * 0.6) ? SNOW[i < 0 ? 0 : 2] : i < 0 ? 0xff9c4a : i > n * 0.5 ? 0xbf5628 : 0xf07c2e); }
      snowCap(s, x - 7, x + 8, base, 3, seed + x);
    }
    p.lights.push({ x: sx, y: sy, r: 46 }, { x: apex, y: top + 14, r: 52 });
    return;
  }
  // the garden: glowing arrow sprouts, or small wisps on stakes
  for (let i = 0; i < 3; i++) {
    const x = x1 + 3 + i * 12, h = 9 + (i % 2) * 5, bud = goodIcon(good, 3);
    s.rect(x + 5, base - h, 1, h, good === 'jump' ? 0x365536 : WOOD[1]);
    if (good === 'jump') { s.rect(x + 3, base - 4, 2, 1, 0x7f9440); s.rect(x + 6, base - 6, 2, 1, 0x7f9440); }
    shine(bud, x + 5 - (bud.w >> 1), base - h - 7);
  }
  p.lights.push({ x: sx, y: sy, r: 46 }, { x: apex, y: top + 14, r: 52 }, { x: x1 + 20, y: base - 12, r: 30 });
}

const SKULL = ['..#######..', '.#########.', '.#########.', '.#..###..#.', '.#..###..#.', '.####.####.', '..#######..', '...#.#.#...', '...#.#.#...'];
const RED = [0xea6350, 0xd0413c, 0x96283a], PLUM = [0x8a7ac8, 0x5a4a98, 0x3a2c6c], PITCH = [0x4a4468, 0x34304e, 0x221e38];

/** The big name board across the front of a restaurant, lit after dark. */
const BOARD = { w: 58, h: 13, y: -7 };

/** Everything that turns a house into Pirates, Crusty's or the lantern maker's. The name is written on afterwards. */
function namedFront(p: Paint, b: BuildingSpec, apex: number, eave: number, ridgeY: number, base: number, x0: number, x1: number) {
  const { s, glow } = p, pirates = b.named === 'Pirates', maker = b.named === 'Lanterns', { seed } = b, sx = apex, sy = Math.round(eave - b.roof * 0.4), [lit, mid, deep] = pirates ? PITCH : maker ? PLUM : RED;
  const both = (x: number, y: number, c: number) => { s.set(x, y, c); glow.set(x, y, c); };
  // a round sign in the gable
  for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
    const d = Math.hypot(x, y);
    if (d < 13.3) s.set(sx + x, sy + y, d > 11.4 ? OAK[x + y < 0 ? 4 : 1] : pirates || maker ? mix(mid, deep, clamp((x + y + 12) / 24)) : mix(0xf6ead0, 0xd8b888, clamp((x + y + 12) / 26)));
    if (d < 11.4) glow.set(sx + x, sy + y, pirates || maker ? 0x3c2c50 : 0xffe9b0);
  }
  if (pirates) {
    for (const [a, c] of [[-1, 1], [1, 1]]) for (let i = -8; i <= 8; i++) { both(sx + i, sy + 3 + Math.round(a * c * i * 0.5), SNOW[1]); both(sx + i, sy + 4 + Math.round(a * c * i * 0.5), SNOW[3]); }
    SKULL.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') both(sx - 5 + i, sy - 7 + j, i > 7 ? SNOW[3] : SNOW[0]); else if (j > 1 && j < 9 && i > 1 && i < 9) both(sx - 5 + i, sy - 7 + j, 0x221e38); }));
  } else if (maker) paper(s, glow, sx, sy - 8, 15, 15, 1);
  else {
    // a slice of pizza
    for (let y = -8; y <= 9; y++) { const n = Math.round((9 - y) * 0.5); for (let x = -n; x <= n; x++) both(sx + x, sy + y, y < -5 ? (y < -7 ? 0xe0a45c : 0xb97434) : x === n ? 0xe0a13a : 0xffd257); }
    for (const [x, y] of [[-4, -3], [2, -4], [-1, 1], [2, 0]]) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 0], [0, 2]]) if (sx + x + i <= sx + (9 - y - j) * 0.5) both(sx + x + i, sy + y + j, i + j > 2 ? RED[2] : RED[1]);
    both(sx - 2, sy - 4, 0x7f9440); both(sx + 1, sy + 4, 0x7f9440); both(sx - 3, sy + 1, 0x7f9440);
  }
  snowCap(s, sx - 10, sx + 11, sy - 10, 4, seed + 41);
  // the board
  const l = apex - (BOARD.w >> 1), top = eave + BOARD.y;
  s.rect(l - 2, top - 2, BOARD.w + 4, BOARD.h + 4, planks(OAK, seed, 4, false)); s.rect(l, top, BOARD.w, BOARD.h, (x, y) => mix(mid, deep, clamp((y - top) / BOARD.h) * 0.8 + (hash(x >> 3, y, seed) - 0.5) * 0.15)); s.rect(l, top, BOARD.w, 1, lit);
  glow.rect(l, top, BOARD.w, BOARD.h, pirates ? 0x4a3058 : maker ? 0x5a4a98 : 0xb83a3c);
  snowCap(s, l - 4, l + BOARD.w + 4, top - 2, 4, seed + 42);
  if (pirates) {
    // a porthole where a window would be
    const px = x0 + 19, py = base - 30;
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {
      const d = Math.hypot(x, y);
      if (d < 7.4 && x && y) pane(p, px + x, py + y, seed); else if (d < 10.3) s.set(px + x, py + y, d < 7.4 ? 0xcd8a2c : x + y < -2 ? 0xffdc78 : x + y > 6 ? 0x8a5a2c : 0xe0a13a);
    }
    for (let i = 0; i < 6; i++) s.set(px + Math.cos(i * 1.047) * 9, py + Math.sin(i * 1.047) * 9, 0x5b3a2c);
    snowCap(s, px - 7, px + 8, py - 9, 3, seed + 43);
    // the flag on the roof
    const fx = apex + 11, fy = ridgeY - 32;
    s.rect(fx, fy, 2, 34, planks(OAK, 4, 2)); s.rect(fx - 1, fy - 2, 4, 2, 0xf5bd3f);
    for (let x = 0; x < 24; x++) { const y = fy + 1 + Math.round(Math.sin(x / 4) * 1.6); for (let j = 0; j < 15 - (x > 20 ? (x & 1) * 2 : 0); j++) s.set(fx + 2 + x, y + j, j === 0 ? PITCH[0] : Math.sin(x / 4 + 1) > 0.3 ? PITCH[2] : PITCH[1]); }
    for (const [x, y, w] of [[10, 4, 5], [9, 5, 7], [9, 6, 1], [12, 6, 1], [15, 6, 1], [9, 7, 7], [10, 8, 5], [11, 9, 1], [13, 9, 1]]) s.rect(fx + x, fy + y, w, 1, SNOW[0]);
    s.line(fx + 7, fy + 10, fx + 17, fy + 13, SNOW[1]); s.line(fx + 17, fy + 10, fx + 7, fy + 13, SNOW[1]);
    p.lights.push({ x: px, y: py, r: 32 });
  } else if (maker) {
    // his work, hung all along the eaves
    [x0 + 9, x0 + 21, x1 - 8, x1 + 7, x1 + 19, x1 + 31, x1 + 43].forEach((x, i) => { const y = eave + 10 + (i > 2 ? 4 : 0), cord = 2 + (i * 5) % 4; s.rect(x, y - 3, 1, cord + 3, 0x33304a); paper(s, glow, x, y + cord, i % 2 ? 7 : 9, i % 2 ? 7 : 9, i + 2); });
    p.lights.push({ x: x1 + 24, y: eave + 20, r: 40 });
  } else {
    // a striped awning over the door and window, and a menu outside
    const from = x0 + 7, to = x1 - 6, y0 = eave + 9;
    for (let x = from; x < to; x++) { const n = Math.floor((x - from) / 6), long = 8 + ((x - from) % 6 > 0 && (x - from) % 6 < 5 ? 2 : 0); for (let j = 0; j < long; j++) s.set(x, y0 + j, mix(n & 1 ? SNOW[1] : RED[1], OUTLINE, j > long - 3 ? 0.3 : 0.05)); }
    snowCap(s, from - 1, to + 1, y0 + 1, 4, seed + 44);
    const mx = x1 + 5, my = base - 19;
    s.rect(mx, my, 15, 20, planks(OAK, seed, 3)); s.rect(mx + 2, my + 2, 11, 13, 0x2c3048);
    for (let y = 0; y < 5; y++) s.rect(mx + 5 + (y >> 1), my + 4 + y, 5 - y, 1, y ? 0xffd257 : 0xe0a45c);
    s.rect(mx + 4, my + 11, 7, 1, SNOW[2]); s.rect(mx + 4, my + 13, 5, 1, SNOW[2]);
    snowCap(s, mx - 1, mx + 16, my, 3, seed + 45);
  }
  p.lights.push({ x: sx, y: sy, r: 42 }, { x: apex, y: top + 6, r: 48 });
}

export function paintBuilding(b: BuildingSpec): Sprite & { width: number } {
  const w = buildingWidth(b), W = w + PAD * 2, H = b.wall + b.roof + TOP + BELOW;
  const s = new Surface(W, H), glow = new Surface(W, H);
  const p: Paint = { s, glow, lights: [] };
  const { seed, half, side } = b;
  const base = H - BELOW, eave = base - b.wall, ridgeY = eave - b.roof;
  const x0 = PAD, apex = x0 + half, x1 = x0 + half * 2;
  const roofY = (x: number) => ridgeY + (Math.abs(x - apex) / half) * b.roof;

  // Chimney
  const chX = Math.round(apex + side * 0.62), chTop = ridgeY - 20;
  s.rect(chX, chTop, 18, 44, stone(WARM_STONE, seed, 6, 9));
  s.rect(chX + 13, chTop + 4, 5, 40, stone(COOL_STONE, seed, 6, 9));
  s.rect(chX - 2, chTop, 22, 5, stone(WARM_STONE, seed + 1, 5, 8));
  snowCap(s, chX - 3, chX + 21, chTop + 1, 6, seed + 2);
  icicles(s, chX - 1, chX + 19, () => chTop + 5, 4, seed);

  // Long wall, in shade under the eaves
  const wallR = x1 + side - 7, cool = b.front === 'log' ? logs(seed) : stone(COOL_STONE, seed + 7, 7, 13);
  s.rect(x1 - 2, eave - 6, wallR - x1 + 2, b.wall + 6, (x, y) => {
    const depth = (y - eave) / 20;
    return mix(cool(x, y), 0x272a4c, clamp(0.62 - depth * 0.42, b.front === 'log' ? 0.24 : 0.06, 0.62));
  });

  // Gable front
  const plain = plaster(seed), brick = stone(WARM_STONE, seed + 8), log = logs(seed);
  const floor2 = (b.counter ?? b.wall - 70) > 0 ? base - storey(b) : eave, trade = b.sells && GOOD_COLOURS[b.sells];
  const blocks = stone(ICE_BLOCKS, seed + 5, 10, 17);
  const skin: Shade = (x, y) => {
    if (b.sells === 'snow') return y > base - 9 ? brick(x, y) : mix(blocks(x, y), 0xf4fdff, fbm((x + y) / 9, (y - x) / 14, seed) > 0.6 ? 0.45 : 0);
    if (b.front === 'log') return trade ? mix(log(x, y), trade[1], b.sells === 'police' ? 0.5 : 0.3) : log(x, y);
    if (y > base - 9) return brick(x, y);
    if (b.front === 'stone' && y > floor2) return brick(x, y);
    // stone corners and a few patches where the plaster has fallen off
    if (y > floor2 && (x < x0 + 10 + (Math.floor(y / 7) & 1) * 4 || x > x1 - 8 - (Math.floor(y / 7) & 1) * 4)) return brick(x, y);
    if (y > floor2 && fbm(x / 9, y / 6, seed + 4) > 0.74) return brick(x, y);
    return trade ? mix(plain(x, y), trade[b.sells === 'ghost' ? 2 : 1], b.sells === 'ghost' ? 0.6 : b.sells === 'police' ? 0.68 : 0.42) : plain(x, y);
  };
  for (let x = x0 + 4; x < x1; x++) for (let y = Math.max(ridgeY + 4, Math.round(roofY(x))); y < base; y++) {
    const shadow = clamp(1 - (y - roofY(x)) / 13) * 0.42;
    s.set(x, y, mix(skin(x, y), 0x4a2f55, y < eave + 8 ? shadow : 0));
  }
  if (b.front !== 'log') {
    // Timber frame
    const beam = planks(WOOD, seed, 4, false), post = planks(WOOD, seed + 1, 4);
    s.rect(x0 + 2, eave - 1, half * 2 - 2, 7, beam); s.rect(x0 + 2, eave + 5, half * 2 - 2, 1, OUTLINE);
    if (floor2 !== eave) { s.rect(x0 + 4, floor2 - 3, half * 2 - 5, 6, beam); s.rect(x0 + 4, eave + 5, 4, floor2 - eave, post); s.rect(x1 - 5, eave + 5, 4, floor2 - eave, post); }
    const third = half * 0.58;
    for (const d of [-1, 1]) {
      s.rect(apex + d * third - 2, roofY(apex + third), 4, eave - roofY(apex + third), post);
      s.line(apex + d * (half - 9), eave - 2, apex + d * (third + 2), roofY(apex + third) + 9, OAK[1], 3);
    }
  }

  // Windows and door
  const doorW = b.half > 50 ? 22 : 17, doorH = b.half > 50 ? 38 : 31;
  const doorX = b.half > 50 ? Math.round(apex - doorW / 2) : Math.round(apex + 5);
  const gw = b.half > 50 ? 17 : 13;
  if (!b.sells && !b.named) windowAt(p, Math.round(apex - gw / 2), Math.round(eave - b.roof * 0.47), gw, b.half > 50 ? 27 : 20, seed + 3, { arch: true });
  if (b.half > 50) {
    windowAt(p, x0 + 15, base - 35, 12, 15, seed + 4, { box: true });
    windowAt(p, x1 - 24, base - 35, 12, 15, seed + 5, { box: true });
  } else if (b.named && b.named !== 'Pirates') windowAt(p, x0 + 13, base - 33, 13, 15, seed + 4, {});
  else if (!b.sells && !b.named) windowAt(p, x0 + 14, base - 37, 12, 15, seed + 4, { box: true });
  if (b.wall > 70 && b.half <= 50 && !b.sells) for (const wx of [x0 + 15, x1 - 27]) windowAt(p, wx, eave + 13, 11, 14, seed + wx, {});
  const street = b.counter === 0;   // the counter is where the door would be
  if (!street) doorAt(p, doorX, base - 3, doorW, doorH, DOORS[b.door], seed + 6);
  for (let wx = x1 + 11; wx + 16 < wallR; wx += 32) {
    windowAt(p, wx, base - (b.wall > 70 ? 42 : 36), 11, 14, seed + wx, { shutters: true });
    if (b.wall > 78) windowAt(p, wx, eave + 15, 11, 13, seed + wx + 1, {});
  }

  if (b.named) namedFront(p, b, apex, eave, ridgeY, base, x0, x1);
  if (b.sells) shopFront(p, b, apex, eave, floor2, base, x1);

  // Ivy climbing the corner
  if (b.ivy) {
    const c: Circle[] = [];
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      c.push([x1 - 3 + (hash(i, 0, seed) - 0.5) * lerp(24, 9, t), eave + 7 + t * (b.wall - 12), 3 + hash(i, 1, seed) * 5 * (1 - t * 0.45)]);
    }
    puff(s, c, LEAVES[b.ivy], seed, 0.85);
    for (let i = 0; i < 9; i++) s.rect(x1 - 12 + hash(i, 5, seed) * 20, eave + 6 + hash(i, 6, seed) * b.wall * 0.6, 3, 1, SNOW[1]);
  }

  // Long roof side
  const eaveEdge = (x: number) => eave + 5 + noise(x / 8, 0, seed + 3) * 5;
  s.rect(x1, eave, side + 4, 5, WOOD[0]);
  (isTropical() ? claySlope : snowSlope)(s, (t) => lerp(apex, x1 + 3, t), (t) => lerp(apex + side, x1 + side + 3, t), ridgeY - 3, eave + 2, seed);
  for (let x = x1 - 2; x < x1 + side + 7; x++) for (let y = eave; y < (isTropical() ? eave + 5 : eaveEdge(x)); y++) s.set(x, y, isTropical() ? CLAY[y > eave + 2 ? 0 : x % 7 < 3 ? 3 : 2] : y > eaveEdge(x) - 2 ? SNOW[4] : y > eaveEdge(x) - 4 ? SNOW[3] : SNOW[2]);
  icicles(s, x1, x1 + side + 5, eaveEdge, 12, seed + 5);
  snowCap(s, apex - 2, apex + side + 6, ridgeY + 1, 5, seed + 9);

  // Dormer
  if (side > 50) {
    const dx = Math.round(x1 + side * 0.2), dy = Math.round(ridgeY + b.roof * 0.46), dw = 19;
    s.rect(dx, dy, dw, 25, planks(WOOD, seed, 4));
    for (let i = -4; i < dw + 4; i++) { const h = Math.round(11 - Math.abs(i - dw / 2 + 0.5) * 0.95); if (h > 0) s.rect(dx + i, dy - h, 1, h + 1, WOOD[2]); }
    for (let j = 0; j < 14; j++) for (let i = 0; i < 9; i++) if (i !== 4 && j !== 6) pane(p, dx + 5 + i, dy + 4 + j, seed);
    p.lights.push({ x: dx + 9, y: dy + 10, r: 26 });
    snowCap(s, dx - 6, dx + dw + 6, (x) => dy - 11 + Math.abs(x - dx - dw / 2 + 0.5) * 0.95, 6, seed + 12);
    snowCap(s, dx - 3, dx + dw + 3, dy + 25, 5, seed + 13);
  }

  // Front edges of the roof: bargeboard, then a thick roll of snow
  for (let x = x0 - 8; x < x1 + 5; x++) {
    const y = Math.round(roofY(x));
    for (let j = 0; j < 6; j++) s.set(x, y + 1 + j, j === 5 ? OUTLINE : j === 0 ? WOOD[1] : trade ? trade[x % 7 === 0 ? 3 : 2] : WOOD[x % 7 === 0 ? 1 : 3 - (j >> 1)]);
    if (isTropical()) { for (let j = 0; j < 5; j++) s.set(x, y + 1 - j, j === 0 ? CLAY[0] : j === 4 && x % 7 > 4 ? CLAY[1] : CLAY[(x % 7 < 3 ? 4 : 3) - (x > apex ? 1 : 0)]); continue; }
    const thick = 9 + noise(x / 5, 0, seed + 20) * 4;
    for (let j = 0; j < thick; j++) s.set(x, y + 1 - j, j < 1 ? SNOW[4] : j < 3 ? SNOW[3] : j < 5 && x > apex ? SNOW[2] : j > thick - 3 || x < apex ? SNOW[0] : SNOW[1]);
  }
  icicles(s, x0 - 7, x1 + 2, (x) => roofY(x) + 3, 7, seed + 21);

  // A couple of windblown leaves, and snow drifted against the walls
  for (let i = 0; i < 3; i++) {
    const lx = x1 + hash(i, 8, seed) * side * 0.7, ly = ridgeY + 14 + hash(i, 9, seed) * b.roof * 0.55;
    s.rect(lx, ly, 3, 1, 0xc9683a); s.rect(lx + 1, ly - 1, 1, 3, 0xa84a30);
  }
  snowCap(s, x0 - 5, street ? apex - 27 : doorX - 9, base + 2, 7, seed + 30);
  snowCap(s, street ? apex + 28 : doorX + doorW + 9, wallR + 6, base + 2, 8, seed + 31);

  for (const l of p.lights) { l.x -= PAD; l.y -= base; }
  const img = s.toCanvas(), shine = glow.toCanvas();
  if (b.named) for (const c of [img, shine]) drawText(c.getContext('2d')!, b.named, apex + 0.5, eave + BOARD.y + 3, 1, b.named === 'Pirates' ? '#ffe08f' : '#fff3c4');
  return { img, glow: shine, ox: PAD, oy: base, lights: p.lights, smoke: isTropical() ? undefined : { x: chX + 9 - PAD, y: chTop - 5 - base }, width: w };
}

/** Turn a building to face the other way, keeping its left edge as the anchor. */
export function mirror(b: Sprite & { width: number }): Sprite & { width: number } {
  const flip = (c: HTMLCanvasElement) => {
    const f = document.createElement('canvas');
    f.width = c.width; f.height = c.height;
    const g = f.getContext('2d')!;
    g.scale(-1, 1); g.drawImage(c, -c.width, 0);
    return f;
  };
  return {
    ...b, img: flip(b.img), glow: b.glow && flip(b.glow),
    lights: b.lights.map((l) => ({ ...l, x: b.width - l.x })),
    smoke: b.smoke && { x: b.width - b.smoke.x, y: b.smoke.y },
  };
}

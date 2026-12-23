import type { Sprite } from './buildings.ts';
import { pane, type Paint } from './buildings.ts';
import { COTTAGE } from '../../maps/level.ts';
import { drawText } from '../tools/font.ts';
import { COOL_STONE, OAK, OUTLINE, SNOW, WARM_STONE, WOOD, icicles, planks, snowCap, stone } from '../tools/materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick } from '../tools/surface.ts';

// The end of the road: Mass's cottage, after the two photos in References. Cedar boards, a green
// metal roof, a deck on granite with a fire going, a birch and a flag. Under a lot of snow.

const CEDAR = [0x6a2f2a, 0x8a4230, 0xa85638, 0xc06c44, 0xd88a58];
const METAL = [0x173f42, 0x1f5c54, 0x2c7f6a, 0x43a283, 0x74c9a4];
const GRANITE = [0x55536e, 0x6e6a82, 0x8b8597, 0xa99fa8, 0xc8babb];
const FRAME = [0xb4c0e0, 0xe4ebf8];
const IRON = 0x33304a, SEED = 211;

/** A big window in a pale frame, with a low sash. */
function wide(p: Paint, x: number, y: number, w: number, h: number) {
  p.s.rect(x - 2, y - 2, w + 4, h + 4, FRAME[1]); p.s.rect(x - 2, y + h + 1, w + 4, 1, FRAME[0]); p.s.rect(x + w + 1, y - 2, 1, h + 4, FRAME[0]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (j === h - 8) p.s.set(x + i, y + j, FRAME[1]); else pane(p, x + i, y + j, SEED + x);
  snowCap(p.s, x - 4, x + w + 4, y + h + 3, 3, SEED + x);
  p.lights.push({ x: x + w / 2, y: y + h / 2, r: 36 });
}

/** A low, wide garden chair with a slatted back. */
function chair(s: Surface, x: number, y: number, c: readonly number[], flip: boolean) {
  const at = (i: number, j: number, w: number, h: number, k: number) => s.rect(flip ? x + 13 - i - w : x + i, y - j, w, h, k);
  for (let i = 0; i < 4; i++) at(i * 2, 14 - (i === 0 || i === 3 ? 0 : 1), 2, 10, i % 2 ? c[1] : c[0]);
  at(1, 5, 10, 2, c[1]); at(1, 4, 10, 1, c[2]); at(6, 8, 7, 1, c[1]); at(11, 7, 1, 7, c[2]); at(2, 3, 1, 3, c[2]);
  at(1, 7, 8, 2, SNOW[1]); at(0, 16, 8, 2, SNOW[0]); at(7, 9, 5, 1, SNOW[0]);
}

/** The deck's railing and the snow on it, with a gap at the steps. */
function rail(s: Surface, deck: number) {
  const gate = (x: number) => x > 34 && x < 70;
  for (let x = 12; x < 272; x++) if (!gate(x)) { if (x % 5 === 0) s.rect(x, deck - 15, 1, 15, IRON); s.set(x, deck - 15, IRON); s.set(x, deck - 2, IRON); }
  for (const x of [11, 34, 70, 130, 200, 271]) s.rect(x - 1, deck - 17, 3, 18, IRON);
  snowCap(s, 9, 37, deck - 15, 3, SEED + 8); snowCap(s, 68, 274, deck - 15, 3, SEED + 9);
  snowCap(s, 8, 36, deck + 1, 4, SEED + 10); snowCap(s, 69, 275, deck + 1, 4, SEED + 11);
}
const greenChair = (s: Surface, deck: number) => chair(s, 70, deck, [0x5f9a80, 0x43806a, 0x2a5a50], false);

/** Just what stands between the road and someone walking along the deck, for drawing over them. */
export function cottageFront() {
  const s = new Surface(COTTAGE.half * 2, 204 + 10), deck = 204 - COTTAGE.deck;
  rail(s, deck); greenChair(s, deck);
  return s.toCanvas();
}
/** From the road up to the top of cottageFront. */
export const FRONT_TOP = 204;

export function massCottage(): Sprite {
  const W = 300, base = 204, s = new Surface(W, base + 10), glow = new Surface(W, base + 10), p: Paint = { s, glow, lights: [] };
  const deck = base - COTTAGE.deck, foot = base - COTTAGE.sill, eave = foot - 42, ridge = eave - 36;

  // Flag, up behind the roof
  s.rect(268, base - 166, 2, 134, COOL_STONE[4]); s.rect(269, base - 166, 1, 134, COOL_STONE[1]); s.rect(267, base - 168, 4, 3, 0xf5bd3f);
  for (let i = 0; i < 24; i++) for (let j = 0; j < 13; j++) {
    const y = base - 163 + j + ((i >> 2) % 3 === 1 ? 1 : 0), leaf = Math.abs(i - 11.5) + Math.abs(j - 6) * 1.1 < 4 && !(j === 4 && Math.abs(i - 11.5) > 2) || (i > 10 && i < 13 && j > 6 && j < 11);
    s.set(270 + i, y, i < 6 || i > 17 || leaf ? ((i >> 2) % 3 === 2 ? 0xa83038 : 0xd0413c) : (i >> 2) % 3 === 2 ? SNOW[2] : SNOW[0]);
  }

  // Chimney
  s.rect(132, ridge - 22, 20, 30, stone(WARM_STONE, SEED, 5, 8)); s.rect(147, ridge - 20, 5, 28, stone(COOL_STONE, SEED, 5, 8)); s.rect(129, ridge - 23, 26, 5, stone(WARM_STONE, SEED + 1, 5, 9));
  snowCap(s, 128, 156, ridge - 22, 6, SEED);

  // Walls: upright cedar boards, redder where the porch is set back
  const boards = planks(CEDAR, SEED, 5);
  s.rect(24, eave, 252, foot - eave, (x, y) => mix(x < 146 ? mix(boards(x, y), 0x6c2436, 0.3) : boards(x, y), 0x2a1c3c, clamp(0.5 - (y - eave) / 26, 0, 0.5)));
  s.rect(24, foot, 252, deck - foot, stone(COOL_STONE, SEED + 2, 5, 11));

  // Long roof: green metal showing where the snow has slid off
  for (let y = ridge; y <= eave; y++) {
    const t = (y - ridge) / (eave - ridge), l = Math.round(lerp(38, 12, t)), r = Math.round(lerp(264, 288, t));
    for (let x = l; x < r; x++) {
      const edge = ridge + (0.66 + (fbm(x / 17, 2, SEED) - 0.5) * 1.1) * (eave - ridge), seam = (x + Math.round((150 - x) * (1 - t) * 0.1)) % 8;
      if (y < edge) s.set(x, y, edge - y < 2 ? SNOW[4] : edge - y < 4 ? SNOW[3] : pick([SNOW[0], SNOW[0], SNOW[1], SNOW[2], SNOW[3]], 0.05 + fbm((x + y) / 15, (y - x * 0.1) / 5, SEED + 1) * 0.65 + (x / W) * 0.15));
      else s.set(x, y, seam === 0 ? METAL[4] : seam === 1 ? METAL[1] : pick([METAL[3], METAL[2], METAL[2]], t * 0.6 + noise(x / 5, y / 4, SEED) * 0.4));
    }
  }
  snowCap(s, 34, 268, ridge + 3, 8, SEED + 3);
  s.rect(11, eave, 278, 4, METAL[2]); s.rect(11, eave, 278, 1, METAL[4]); s.rect(11, eave + 3, 278, 1, METAL[0]);

  // Front gable, low and broad
  const gx = 210, half = 72, rake = (x: number) => Math.round(eave - 26 + (Math.abs(x - gx) / half) * 32);
  for (let x = gx - 62; x < gx + 62; x++) for (let y = rake(x); y < foot; y++) s.set(x, y, mix(boards(x + 2, y), y < rake(x) + 12 ? 0x4a2f55 : 0xf0a060, y < rake(x) + 12 ? 0.4 : 0.1));
  s.rect(gx - 62, eave + 5, 124, 2, CEDAR[0]);
  for (let x = gx - half; x <= gx + half; x++) {
    const y = rake(x), thick = 7 + noise(x / 5, 0, SEED + 4) * 5;
    for (let j = 0; j < 6; j++) s.set(x, y + j, METAL[j === 0 ? 4 : j === 5 ? 0 : x < gx ? 3 : 2]);
    for (let j = 0; j < thick; j++) s.set(x, y - j, j < 1 ? SNOW[4] : j < 3 ? SNOW[3] : j < 5 && x > gx ? SNOW[2] : SNOW[x < gx || j > thick - 3 ? 0 : 1]);
  }
  icicles(s, 14, gx - half, () => eave + 4, 9, SEED + 5); icicles(s, gx - half, gx + half, (x) => rake(x) + 6, 6, SEED + 6);

  // Windows, and the pale door in its corner
  wide(p, 40, eave + 12, 28, 24);
  for (let k = 0; k < 4; k++) wide(p, 159 + k * 27, eave + 13, 21, 25);
  s.rect(103, eave + 7, 22, foot - eave - 7, FRAME[0]); s.rect(105, eave + 9, 18, foot - eave - 9, 0xc8d6f0); s.rect(105, eave + 9, 1, foot - eave - 9, 0xffffff);
  for (let j = 0; j < 15; j++) for (let i = 0; i < 12; i++) pane(p, 108 + i, eave + 12 + j, SEED);
  s.rect(119, foot - 11, 2, 3, 0xe0b45a); p.lights.push({ x: 114, y: eave + 20, r: 34 });
  s.rect(88, eave + 13, 5, 8, 0xe8b04c); s.rect(87, eave + 12, 7, 1, IRON); s.rect(87, eave + 21, 7, 1, IRON); glow.rect(88, eave + 13, 5, 8, 0xffe59a); p.lights.push({ x: 90, y: eave + 17, r: 40 });
  for (let k = 0; k < 3; k++) { const w = 26 + k * 8; s.rect(114 - w / 2, foot + k * 3, w, 3, WOOD[1]); s.rect(114 - w / 2, foot + k * 3, w, 1, SNOW[1]); }

  // Granite under the deck, one boulder against the next
  s.rect(12, deck + 4, 276, 32, 0x35304f);
  const rocks: [number, number, number, number][] = [[22, 24, 17, 13], [102, 12, 22, 11], [92, 27, 21, 9], [142, 18, 25, 17], [185, 11, 20, 11], [180, 27, 22, 9], [222, 19, 20, 16], [259, 13, 20, 12], [264, 27, 24, 9], [240, 30, 12, 6], [118, 31, 12, 6]];
  for (const [cx, cy, rx, ry] of rocks) for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    const u = x / rx, v = y / ry;
    if (Math.abs(u) ** 3 + Math.abs(v) ** 3 > 1 + (noise((cx + x) / 4, (cy + y) / 4, SEED) - 0.5) * 0.3) continue;
    const crack = Math.abs(u * 0.7 + v * 0.3 - 0.15 + (noise(y / 3, cx, SEED) - 0.5) * 0.12) < 0.03;
    s.set(cx + x, deck + 4 + cy + y, crack ? GRANITE[0] : pick([...GRANITE].reverse(), clamp(0.34 + u * 0.26 + v * 0.34 + (fbm((cx + x) / 5, (cy + y) / 4, SEED + 7) - 0.5) * 0.6)));
  }
  for (const [cx, cy, rx, ry] of rocks) if (cy > 20) snowCap(s, cx - rx + 4, cx + rx - 4, deck + 5 + cy - ry, 4, SEED + cx);

  // The deck itself, its rail, and the steps down to the road
  s.rect(10, deck, 262, 5, planks(OAK, SEED, 9)); s.rect(10, deck, 262, 1, OAK[4]); s.rect(10, deck + 4, 262, 1, WOOD[0]);
  rail(s, deck);
  icicles(s, 72, 270, () => deck + 5, 5, SEED + 12);
  for (let k = 0; k < 7; k++) {
    const y = deck + k * 5, x = 36 - k, w = 33 + k * 2;
    s.rect(x, y, w, 5, WOOD[1]); s.rect(x, y, w, 2, k ? OAK[3] : OAK[4]); s.rect(x + 1, y, w * 0.4, 1, SNOW[0]); s.rect(x + w * 0.62, y, w * 0.36, 1, SNOW[1]);
  }

  // Chairs round a fire, this side of the rail so they show
  const BLUE = [0x5b78a8, 0x43608f, 0x2c4270];
  greenChair(s, deck); chair(s, 142, deck, BLUE, false); chair(s, 158, deck, BLUE, false); chair(s, 192, deck, BLUE, true); chair(s, 208, deck, BLUE, true);
  s.rect(176, deck - 6, 13, 3, 0x7a4034); s.rect(178, deck - 3, 9, 2, 0x5a2c30); s.rect(179, deck - 1, 1, 2, IRON); s.rect(185, deck - 1, 1, 2, IRON);
  for (const [x, h, c] of [[178, 4, 0xe87e34], [180, 8, 0xf0a048], [182, 11, 0xffcf6b], [184, 7, 0xf0a048], [186, 4, 0xe87e34]]) for (const g of [s, glow]) { g.rect(x, deck - 6 - h, 2, h, c); g.rect(x, deck - 8, 2, 2, 0xffe59a); }
  p.lights.push({ x: 183, y: deck - 9, r: 58 });

  // Birch, in front of the corner
  for (let y = base - 150; y < base; y++) {
    const x = 281 + Math.round(Math.sin(y / 34) * 3), w = y > base - 70 ? 5 : y > base - 115 ? 4 : 3;
    for (let i = 0; i < w; i++) s.set(x + i, y, hash(y >> 1, i >> 1, SEED) > 0.86 ? OUTLINE : i === 0 ? 0xffffff : i === w - 1 ? 0xa9a6c4 : 0xe6e4ee);
  }
  for (const [y, dx, dy] of [[118, -24, -22], [104, 15, -20], [92, -18, -24], [132, -20, -14], [140, 13, -22], [126, 15, -14]]) {
    const x = 282; s.line(x, base - y, x + dx, base - y + dy, 0xb8b4cc, 1); s.line(x, base - y - 1, x + dx, base - y + dy - 1, SNOW[0], 1);
    s.line(x + dx * 0.6, base - y + dy * 0.6, x + dx * 1.1, base - y + dy * 0.5, 0xb8b4cc, 1);
  }

  snowCap(s, 0, 32, base + 3, 8, SEED + 13); snowCap(s, 66, 298, base + 3, 8, SEED + 14); snowCap(s, 28, 74, base + 4, 4, SEED + 15);
  for (const l of p.lights) { l.x -= W / 2; l.y -= base; }
  return { img: s.toCanvas(), glow: glow.toCanvas(), ox: W / 2, oy: base, lights: p.lights, smoke: { x: 142 - W / 2, y: ridge - 28 - base } };
}

/** The finish: a timber arch over the road, with the line right under its middle. */
export function finishArch(): Sprite {
  const s = new Surface(124, 112), glow = new Surface(124, 112), base = 106;
  for (const x of [14, 105]) { s.rect(x, 14, 5, base - 14, planks(OAK, x, 3)); s.rect(x + 4, 14, 1, base - 14, OAK[0]); snowCap(s, x - 6, x + 11, base + 3, 6, x); }
  s.line(19, 56, 30, 44, OAK[1], 3); s.line(104, 56, 93, 44, OAK[1], 3);
  s.rect(6, 10, 112, 35, planks(WOOD, 31, 9, false)); s.rect(6, 10, 112, 2, OAK[4]); s.rect(6, 10, 2, 35, OAK[4]); s.rect(116, 10, 2, 35, OAK[1]);
  for (let x = 8; x < 116; x++) for (let y = 38; y < 44; y++) s.set(x, y, ((x - 8) / 3 | 0) + ((y - 38) / 3 | 0) & 1 ? OUTLINE : SNOW[1]);
  snowCap(s, 2, 122, 10, 8, 33); icicles(s, 8, 116, () => 45, 7, 34);
  const lights = [22, 102].map((x) => { s.rect(x - 1, 46, 2, 5, IRON); s.rect(x - 3, 51, 6, 1, IRON); s.rect(x - 2, 52, 4, 6, 0xe8b04c); s.rect(x - 3, 58, 6, 1, IRON); glow.rect(x - 2, 52, 4, 6, 0xffe59a); return { x: x - 62, y: 55 - base, r: 44 }; });
  const img = s.toCanvas(), shine = glow.toCanvas();
  // lit after dark too, so nobody misses it
  for (const c of [img, shine]) { const g = c.getContext('2d')!; drawText(g, "Mass's cottage", 62, 13, 1, '#ffe9b0'); drawText(g, 'Finish', 62, 22, 2, '#ffffff'); }
  return { img, glow: shine, ox: 62, oy: base, lights };
}

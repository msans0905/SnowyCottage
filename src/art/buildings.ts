import { buildingWidth, type BuildingSpec } from '../buildings.ts';
import { COOL_STONE, DOORS, LEAVES, OAK, OUTLINE, SNOW, WARM_STONE, WOOD, icicles, logs, planks, plaster, puff, snowCap, stone, type Circle } from './materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick, type Shade } from './surface.ts';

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
const LIT = [0xffb347, 0xffcf6b, 0xffe59a, 0xfff3c4];

interface Paint { s: Surface; glow: Surface; lights: Sprite['lights'] }

function pane(p: Paint, x: number, y: number, seed: number) {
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
  const floor2 = b.wall > 70 ? eave + Math.round(b.wall * 0.42) : eave;
  const skin: Shade = (x, y) => {
    if (b.front === 'log') return log(x, y);
    if (y > base - 9) return brick(x, y);
    if (b.front === 'stone' && y > floor2) return brick(x, y);
    // stone corners and a few patches where the plaster has fallen off
    if (y > floor2 && (x < x0 + 10 + (Math.floor(y / 7) & 1) * 4 || x > x1 - 8 - (Math.floor(y / 7) & 1) * 4)) return brick(x, y);
    if (y > floor2 && fbm(x / 9, y / 6, seed + 4) > 0.74) return brick(x, y);
    return plain(x, y);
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
  windowAt(p, Math.round(apex - gw / 2), Math.round(eave - b.roof * 0.47), gw, b.half > 50 ? 27 : 20, seed + 3, { arch: true });
  if (b.half > 50) {
    windowAt(p, x0 + 15, base - 35, 12, 15, seed + 4, { box: true });
    windowAt(p, x1 - 24, base - 35, 12, 15, seed + 5, { box: true });
  } else windowAt(p, x0 + 14, base - 37, 12, 15, seed + 4, { box: true });
  if (b.wall > 70 && b.half <= 50) for (const wx of [x0 + 15, x1 - 27]) windowAt(p, wx, eave + 13, 11, 14, seed + wx, {});
  doorAt(p, doorX, base - 3, doorW, doorH, DOORS[b.door], seed + 6);
  for (let wx = x1 + 11; wx + 16 < wallR; wx += 32) {
    windowAt(p, wx, base - (b.wall > 70 ? 42 : 36), 11, 14, seed + wx, { shutters: true });
    if (b.wall > 78) windowAt(p, wx, eave + 15, 11, 13, seed + wx + 1, {});
  }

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
  snowSlope(s, (t) => lerp(apex, x1 + 3, t), (t) => lerp(apex + side, x1 + side + 3, t), ridgeY - 3, eave + 2, seed);
  for (let x = x1 - 2; x < x1 + side + 7; x++) for (let y = eave; y < eaveEdge(x); y++) s.set(x, y, y > eaveEdge(x) - 2 ? SNOW[4] : y > eaveEdge(x) - 4 ? SNOW[3] : SNOW[2]);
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
    for (let j = 0; j < 6; j++) s.set(x, y + 1 + j, j === 5 ? OUTLINE : j === 0 ? WOOD[1] : WOOD[x % 7 === 0 ? 1 : 3 - (j >> 1)]);
    const thick = 9 + noise(x / 5, 0, seed + 20) * 4;
    for (let j = 0; j < thick; j++) s.set(x, y + 1 - j, j < 1 ? SNOW[4] : j < 3 ? SNOW[3] : j < 5 && x > apex ? SNOW[2] : j > thick - 3 || x < apex ? SNOW[0] : SNOW[1]);
  }
  icicles(s, x0 - 7, x1 + 2, (x) => roofY(x) + 3, 7, seed + 21);

  // A couple of windblown leaves, and snow drifted against the walls
  for (let i = 0; i < 3; i++) {
    const lx = x1 + hash(i, 8, seed) * side * 0.7, ly = ridgeY + 14 + hash(i, 9, seed) * b.roof * 0.55;
    s.rect(lx, ly, 3, 1, 0xc9683a); s.rect(lx + 1, ly - 1, 1, 3, 0xa84a30);
  }
  snowCap(s, x0 - 5, doorX - 9, base + 2, 7, seed + 30);
  snowCap(s, doorX + doorW + 9, wallR + 6, base + 2, 8, seed + 31);

  for (const l of p.lights) { l.x -= PAD; l.y -= base; }
  return { img: s.toCanvas(), glow: glow.toCanvas(), ox: PAD, oy: base, lights: p.lights, smoke: { x: chX + 9 - PAD, y: chTop - 5 - base }, width: w };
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

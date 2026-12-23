import type { PlatformKind } from '../../../maps/level.ts';
import { CLAY, COOL_STONE, MARBLE, OAK, OUTLINE, PALM, SAND, THATCH, WOOD, planks } from '../../tools/materials.ts';
import { Surface, clamp, fbm, hash, mix, noise, pick } from '../../tools/surface.ts';

// Everything racers can stand on in Cuba. Like all platforms, each gets a full outline.
// L is the left edge and T the landing line in every picture.

export interface PlatformArt { img: HTMLCanvasElement; glow?: HTMLCanvasElement; ox: number; top: number }
interface Pad { s: Surface; g: Surface; w: number; up: number; seed: number; T: number; foot: number }
const L = 8, BRASS = [0xfff0b0, 0xf0c860, 0xd09a3c, 0x96682c], BAMBOO = [0xf0dc94, 0xd8b868, 0xb48e48, 0x86643a], ROPE = [0xf0e0b8, 0xc8ac7c], FELT = [0xf08c74, 0xd8604c, 0xa83c44];
const pole = (s: Surface, x: number, y: number, to: number) => s.rect(x, y, 4, to - y, (i, j) => (j % 13 === 0 ? BAMBOO[3] : BAMBOO[Math.min(3, i - x)]));

/** Suitcases, one on another. */
function luggage({ s, w, T, foot, seed }: Pad) {
  const c = seed % 4 ? [[0xb87848, 0x7a4a34], [0x4c9c94, 0x2c6468]] : [[0xd0605c, 0x8c3444], [0xc89c58, 0x8a6438]], mid = T + Math.round((foot - T) * 0.48);
  for (const [x, y, wide, to, [a, b]] of [[L, T, w, mid, c[0]], [L - 2, mid, w + 4, foot, c[1]]] as const) { s.rect(x, y, wide, to - y, (i, j) => (j === y ? mix(a, 0xffffff, 0.35) : i > x + wide - 4 || j > to - 3 ? b : a)); for (const k of [6, wide - 9]) s.rect(x + k, y, 3, to - y, b); s.rect(x + wide / 2 - 4, y + 2, 8, 2, BRASS[1]); }
}
/** Marble on carved wood: the front desk. */
function counter({ s, w, T, foot, seed }: Pad) {
  s.rect(L + 3, T + 5, w - 6, foot - T - 5, (x, y) => { const u = (x - L) % 26, v = y - T - 5, inset = u > 4 && u < 22 && v > 5 && v < foot - T - 12; return mix(planks(WOOD, seed, 13)(x, y), inset ? 0x1f5458 : 0xffb060, inset ? 0.75 : 0.12); });
  s.rect(L, T, w, 5, (x, y) => (y === T ? 0xffffff : pick(MARBLE, 0.7 - (y - T) * 0.12 + (fbm(x / 7, y / 3, seed) - 0.5) * 0.5))); s.rect(L + 3, T + 5, w - 6, 1, BRASS[2]); s.rect(L + 3, foot - 4, w - 6, 4, BRASS[3]);
}
/** The gallery above the lobby, on slender columns. */
function gallery({ s, w, T, foot }: Pad) {
  for (const x of [L + 8, L + w - 14]) { s.rect(x, T + 8, 6, foot - T - 8, (i) => MARBLE[4 - Math.min(3, (i - x) >> 1)]); s.rect(x - 3, T + 8, 12, 4, MARBLE[3]); s.rect(x - 3, foot - 5, 12, 5, MARBLE[2]); }
  s.rect(L, T, w, 9, (x, y) => [0xffffff, MARBLE[4], MARBLE[3], BRASS[1], 0x2c6c6c, x % 8 < 4 ? 0xd86c50 : 0x2c6c6c, 0x2c6c6c, BRASS[2], MARBLE[0]][y - T]);
  for (let x = L + 24; x < L + w - 24; x += 22) for (let k = 0; k < 9; k++) s.rect(x + k, T + 9, 1, 3 + ((k * 5 + x) % 6), PALM[1 + (k % 3)]);
}
/** Hangs from the ceiling on a chain. */
function chandelier({ s, g, w, up, T }: Pad) {
  const cx = L + w / 2;
  s.rect(cx - 1, 0, 2, T, (_, y) => BRASS[y % 4 < 2 ? 1 : 3]); for (const d of [-1, 1]) s.line(cx, T - 22, cx + d * (w / 2 - 4), T, BRASS[2]);
  s.rect(L, T, w, 5, (x, y) => BRASS[Math.min(3, y - T)]); s.rect(L + 8, T + 5, w - 16, 3, BRASS[2]); s.rect(cx - 4, T + 8, 8, 4, BRASS[1]);
  for (let x = L + 3; x < L + w - 2; x += 7) for (const t of [s, g]) { t.rect(x, T + 6, 3, 6, 0xffe59a); t.rect(x, T + 6, 1, 5, 0xfffbe0); }
  for (const t of [s, g]) for (const [x, h] of [[-8, 5], [-4, 7], [0, 9], [4, 7], [8, 5]]) t.rect(cx + x - 1, T + 12, 2, h, h & 2 ? 0xd8f4ff : 0xffffff);
  return up;
}
/** A porter's trolley: brass rails round a pile of bags. */
function trolley({ s, w, T, foot, seed }: Pad) {
  for (const x of [L, L + w - 3]) s.rect(x, T, 3, foot - T - 6, (i) => BRASS[i - x]);
  s.rect(L, T, w, 4, (_, y) => BRASS[y - T]); s.rect(L - 1, foot - 11, w + 2, 5, FELT[1]); s.rect(L - 1, foot - 11, w + 2, 1, FELT[0]); for (const x of [L + 3, L + w - 9]) s.rect(x, foot - 6, 6, 6, 0x4a4468);
  for (const [x, wide, h, c] of [[6, 14, 16, 0x4c9c94], [21, 17, 11, 0xc89c58], [23, 13, 9, 0xd0605c]] as const) { const y = foot - 11 - h - (c === 0xd0605c ? 11 : 0); s.rect(L + x, y, wide, h, (i) => (i > L + x + wide - 4 ? mix(c, OUTLINE, 0.35) : c)); s.rect(L + x + 4, y, 2, h, mix(c, OUTLINE, 0.4)); s.rect(L + x + wide / 2 - 2, y - 2, 5, 2, WOOD[1]); }
  void seed;
}
/** A rum cask on its side. */
function cask({ s, w, T, foot }: Pad) {
  for (let y = T; y < foot; y++) { const v = (y - T) / (foot - T), n = Math.round(w / 2 - (v - 0.5) ** 2 * 8 + 1); for (let x = -n; x < n; x++) { const hoop = [-n + 3, -n + 4, n - 5, n - 4, -6, 5].includes(x); s.set(L + w / 2 + x, y, hoop ? (v < 0.4 ? 0x8a88a8 : 0x565478) : y % 5 === 0 ? OAK[0] : pick(OAK, 0.85 - v * 0.7 + (noise(x / 6, y, 5) - 0.5) * 0.3)); } }
  s.rect(L + w / 2 - 4, T + 6, 8, 8, 0xf6ead0); s.rect(L + w / 2 - 2, T + 8, 4, 4, 0xb8443c);
}
/** The long bar, with its stools in front. */
function barTop({ s, w, T, foot, seed }: Pad) {
  s.rect(L + 3, T + 5, w - 6, foot - T - 5, (x, y) => mix(planks(WOOD, seed, 9)(x, y), OUTLINE, (x - L) % 43 < 3 ? 0.35 : 0.08)); s.rect(L, T, w, 5, (x, y) => (y === T ? OAK[4] : pick(OAK, 0.75 - (y - T) * 0.14 + (noise(x / 16, y, seed) - 0.5) * 0.3))); s.rect(L + 3, T + 5, w - 6, 1, BRASS[1]); s.rect(L + 3, foot - 7, w - 6, 2, BRASS[2]);
  for (let x = L + 20; x < L + w - 14; x += 33) { s.rect(x - 7, T + 12, 15, 4, FELT[1]); s.rect(x - 7, T + 12, 15, 1, FELT[0]); s.rect(x - 7, T + 15, 15, 1, FELT[2]); s.rect(x - 1, T + 16, 3, foot - T - 16, BRASS[2]); s.rect(x - 1, T + 16, 1, foot - T - 16, BRASS[0]); s.rect(x - 5, foot - 2, 11, 2, BRASS[3]); }
}
/** On the wall, with glasses hanging under it. */
function shelf({ s, w, T, seed }: Pad) {
  s.rect(L, T, w, 5, (x, y) => (y === T ? OAK[4] : y === T + 4 ? OAK[0] : pick(OAK, 0.6 + (noise(x / 9, y, seed) - 0.5) * 0.4)));
  for (const x of [L + 4, L + w - 8]) { s.rect(x, T + 5, 4, 12, BRASS[2]); s.line(x + 2, T + 15, x + (x < L + 9 ? 12 : -10), T + 5, BRASS[3], 2); }
  for (let x = L + 16; x < L + w - 14; x += 7) { s.rect(x + 1, T + 5, 1, 4, 0xffffff); s.rect(x - 1, T + 9, 5, 4, 0xc4ecf4); s.rect(x - 1, T + 9, 1, 4, 0xffffff); }
}
/** A ceiling fan with a lamp under it. */
function fan({ s, g, w, T }: Pad) {
  const cx = L + w / 2;
  s.rect(cx - 1, 0, 3, T, BRASS[2]); s.rect(cx - 1, 0, 1, T, BRASS[0]); s.rect(L, T, w, 4, (x, y) => (Math.abs(x - cx) < 8 ? BRASS[Math.min(3, y - T)] : y === T ? OAK[4] : y === T + 3 ? OAK[0] : (x - L) % 6 === 0 ? OAK[1] : OAK[3]));
  s.rect(cx - 6, T + 4, 13, 4, BRASS[2]); for (const t of [s, g]) for (let y = 0; y < 7; y++) { const n = 6 - (y >> 1); t.rect(cx - n, T + 8 + y, n * 2 + 1, 1, y < 2 ? 0xffd77a : 0xfff3c4); }
}
function parasol({ s, w, T, foot, seed }: Pad) {
  const cx = L + w / 2, [a, b] = [[0xf08c74, 0xfaf2e2], [0x54b8c0, 0xfaf2e2], [0xf8d050, 0xe8785c]][seed % 3];
  s.rect(cx - 1, T + 10, 3, foot - T - 10, (x) => (x === cx - 1 ? 0xffffff : x === cx + 1 ? 0x9a8cb0 : 0xe4dcec)); s.rect(cx - 6, foot - 3, 13, 3, COOL_STONE[3]);
  for (let y = 0; y < 17; y++) { const n = w * 0.36 + Math.sqrt(y / 16) * (w * 0.18); for (let x = Math.round(-n); x <= n; x++) { const band = Math.floor((x / n) * 3.5 + 9) & 1; if (y > 12 && Math.abs((((x + 80) % 9) - 4)) > 17 - y) continue; s.set(cx + x, T + y, mix(band ? a : b, OUTLINE, (y > 12 ? 0.22 : y / 70) + (x > n * 0.5 ? 0.12 : 0))); } }
  s.rect(L + w * 0.14, T, w * 0.72, 1, 0xffffff);
}
function lounger({ s, w, T, foot, seed }: Pad) {
  const c = seed % 2 ? FELT : [0x8fe0d8, 0x54b8c0, 0x2f8098];
  s.rect(L, T, w, 5, (x, y) => ((x - L) % 8 < 4 ? 0xfaf2e2 : c[y === T ? 0 : y > T + 3 ? 2 : 1])); s.rect(L, T + 5, w, 2, OAK[2]); for (const x of [L + 3, L + w - 6]) s.rect(x, T + 7, 3, foot - T - 7, OAK[1]);
}
/** Clear panes in a metal frame. Breaks like ice. */
function glass({ s, w, T, seed }: Pad) {
  for (let y = T; y < T + 9; y++) for (let x = L; x < L + w; x++) { const rim = y < T + 2 || y > T + 7 || x < L + 2 || x > L + w - 3, streak = ((x + y * 2 + seed) % 19) < 3 || ((x + y * 2 + seed) % 19) === 5; if (rim) s.set(x, y, y === T ? 0xffffff : y > T + 7 ? 0x7c9cc0 : 0xc8e4f0); else s.set(x, y, streak ? 0xf4ffff : y < T + 5 ? 0xa8ecf0 : 0x78cce0, streak ? 235 : 165); }
  for (const x of [L + 5, L + w - 9]) { s.rect(x, T + 9, 4, 4, 0x9cb4d0); s.rect(x, T + 9, 4, 1, 0xffffff); }
}
/** Things blown up to lie on in the pool: a lilo, a ring or a flamingo. */
function float({ s, w, T, seed }: Pad) {
  if (w > 38) { s.rect(L, T, w, 9, (x, y) => { const u = (x - L) % 7, c = Math.floor((x - L) / 7) & 1 ? [0xffffff, 0xf4ecf4, 0xc4b8d4] : [0xff9c94, 0xf06464, 0xb84058]; return c[u < 2 && y < T + 5 ? 0 : u > 5 || y > T + 6 ? 2 : 1]; }); s.rect(L - 2, T + 1, 4, 7, 0xf06464); s.rect(L - 2, T + 1, 4, 2, 0xff9c94); return; }
  const pink = seed % 3 > 0;
  for (let y = 0; y < 10; y++) { const n = Math.round(w / 2 + 1 - (Math.max(0, y - 6) ** 2) * 0.5); s.rect(L + w / 2 - n, T + y, n * 2, 1, (x) => (pink ? [0xffc0d4, 0xf888b0, 0xc85a90][y < 3 ? 0 : y < 7 ? 1 : 2] : Math.floor((x - L) / 6) & 1 ? [0xfff0a0, 0xf8d050, 0xc89c38][y < 3 ? 0 : y < 7 ? 1 : 2] : [0xb0f0e8, 0x5cd0c8, 0x349898][y < 3 ? 0 : y < 7 ? 1 : 2])); }
  if (pink) { const x = L + w - 3; s.rect(x, T - 15, 4, 16, 0xf888b0); s.rect(x, T - 15, 1, 16, 0xffc0d4); s.rect(x, T - 18, 7, 6, 0xf888b0); s.rect(x, T - 18, 7, 1, 0xffc0d4); s.rect(x + 6, T - 15, 4, 3, 0x4a4468); s.rect(x + 7, T - 12, 2, 2, 0x4a4468); s.rect(x + 3, T - 16, 2, 2, OUTLINE); }
}
/** A diving board over the pool, on a stand with steps. */
function board({ s, w, T, foot, seed }: Pad) {
  const right = seed > 4000, x0 = right ? L + w - 22 : L + 4;
  for (const x of [x0, x0 + 14]) s.rect(x, T + 5, 4, foot - T - 5, (i) => [0xffffff, 0xd8e0f0, 0xa8b0d0, 0x7880a8][i - x]); for (let y = T + 13; y < foot - 3; y += 8) s.rect(x0 + 3, y, 12, 2, 0xc8d0e4);
  s.rect(L, T, w, 5, (x, y) => { const end = right ? x - L : L + w - 1 - x; return y === T ? 0xffffff : end < 18 ? (Math.floor(end / 6) & 1 ? 0xffffff : 0xe85c54) : y > T + 3 ? 0x2f7098 : 0x5cb4d4; });
}
/** Dry palm leaves: a big roof over a bar, or a little one on a pole. */
function thatch({ s, w, T, foot, seed }: Pad) {
  const cx = L + w / 2, bar = w > 100;
  if (!bar) s.rect(cx - 2, T + 12, 5, foot - T - 12, (x, y) => (y % 13 === 0 ? TRUNK[2] : TRUNK[Math.min(2, (x - cx + 2) >> 1)]));
  for (let x = Math.round(-w / 2 - 4); x <= w / 2 + 4; x++) {
    const e = Math.abs(x) / (w / 2), top = e < 0.9 ? 0 : Math.round((e - 0.9) * 40), low = (bar ? 13 : 15) + hash(x, 0, seed) * 6 + (1 - e) * 2;
    for (let y = top; y < low; y++) s.set(cx + x, T + y, y < 3 ? THATCH[y === top ? 0 : 1] : pick(THATCH, 0.18 + y / 26 + (hash(x + Math.round(y * e * 0.8) * Math.sign(-x), y >> 3, seed) - 0.5) * 0.55 + (x > 0 ? 0.1 : 0)));
  }
  s.rect(cx - w * 0.38, T + 6, w * 0.76, 1, THATCH[4]);
}
const TRUNK = [0xc8a488, 0xa8846c, 0x846456];
/** Boardwalk on posts, with leaves growing up it. */
function deck({ s, w, T, foot, seed }: Pad) {
  for (const x of [L + 5, L + w - 10]) { s.rect(x, T + 6, 5, foot - T - 6, planks(WOOD, x, 3)); s.line(x + 2, T + 20, x + (x < L + 9 ? 14 : -10), T + 7, OAK[1], 2); for (let y = foot - 22; y < foot; y += 3) s.rect(x - 2 + (y % 2) * 4, y, 5, 3, PALM[1 + ((y >> 1) % 3)]); }
  s.rect(L, T, w, 7, (x, y) => ((x - L) % 10 === 0 ? OAK[0] : y === T ? 0xe4bc7c : y > T + 4 ? OAK[1] : pick(OAK, 0.7 + (hash(Math.floor((x - L) / 10), 0, seed) - 0.5) * 0.4)));
  for (let x = L + 3; x < L + w - 3; x += 1) if (hash(x, 4, seed) > 0.6) s.rect(x, T + 7, 1, 2 + hash(x, 5, seed) * 7, PALM[2 + (x & 1)]);
}
/** A log swinging on two creepers. */
function vine({ s, w, T, seed }: Pad) {
  for (const x of [L + 6, L + w - 8]) for (let y = 0; y < T + 3; y++) { s.rect(x + Math.round(Math.sin(y / 15 + x) * 1), y, 2, 1, PALM[y % 5 < 2 ? 2 : 4]); if (y % 11 === 0) s.rect(x - 2 + (y & 1) * 4, y, 3, 2, PALM[1]); }
  s.rect(L, T, w, 9, (x, y) => (x < L + 4 ? ((y - T) % 4 < 2 ? 0xf0d0a0 : 0xc49a70) : pick([0xc8a080, 0xa07c64, 0x785850, 0x523c44], (y - T) / 10 + (noise(x / 7, y, seed) - 0.5) * 0.4))); s.rect(L + 5, T, w - 8, 2, (x) => (noise(x / 4, 0, seed) > 0.42 ? PALM[1] : 0xc8a080));
}
/** A fallen tree. */
function trunk({ s, w, T, foot, seed }: Pad) {
  const h = foot - T;
  s.rect(L, T, w, h, (x, y) => pick([0xc8a080, 0xa07c64, 0x785850, 0x523c44], (y - T) / h * 0.85 + (noise(x / 9, y / 1.5, seed) - 0.5) * 0.5));
  for (let y = 0; y < h; y++) for (let x = 0; x < 9; x++) { const d = Math.hypot((x - 4) * 2, y - h / 2 + 0.5); if (d < h / 2) s.set(L - 4 + x, T + y, d % 4 < 1.4 ? 0xa87c58 : 0xecc898); }
  s.rect(L + 8, T, w - 8, 4, (x, y) => (y - T < 1 + noise(x / 4, 1, seed) * 4 ? PALM[y === T ? 1 : 2] : 0xa07c64)); s.rect(L + 44, T - 4, 2, 4, 0xf6ead0); s.rect(L + 42, T - 7, 6, 3, 0xe85c54);
}
/** A surfboard laid across two bamboo poles. */
function surf({ s, w, T, foot, seed }: Pad) {
  for (const x of [L + 12, L + w - 16]) pole(s, x, T + 5, foot);
  const [a, b] = [[0xf8d860, 0xe86c50], [0x64c8d8, 0xfaf2e2], [0xf08cac, 0xffe08f]][seed % 3];
  for (let x = 0; x < w; x++) { const h = Math.round(Math.min(7, 3 + x * 0.5, 2 + (w - x) * 0.35)); for (let y = 0; y < h; y++) s.set(L + x, T + y, y === 0 ? mix(a, 0xffffff, 0.6) : y > h - 2 ? mix(a, OUTLINE, 0.3) : (x > 16 && x < 21) || (x > 24 && x < 27) || y === 3 ? b : a); }
  s.rect(L + 5, T + 5, 4, 5, b);
}
function hammock({ s, w, T, foot }: Pad) {
  for (const x of [L - 4, L + w]) pole(s, x, T - 16, foot);
  for (let x = 0; x < w; x++) { const e = Math.min(x, w - 1 - x), y0 = Math.max(0, 0), deep = 4 + Math.round(clamp(e / 18) * 9); if (e < 7) s.rect(L + x, T - 8 + e, 1, 3, ROPE[0]); for (let y = y0; y < deep; y++) if (e > 3) s.set(L + x, T + y, y === 0 ? 0xffffff : [0xf08c74, 0xfaf2e2, 0x54b8c0, 0xf8d050][Math.floor(x / 5) % 4] - (y > deep - 3 ? 0x202018 : 0)); if (x % 5 === 0 && e > 8) s.rect(L + x, T + deep, 1, 3, ROPE[1]); }
}
/** A rowing boat, keel up. */
function boat({ s, w, T, foot, seed }: Pad) {
  const [a, b] = seed % 4 ? [[0x8fe0f0, 0x4cb0d0, 0x2c7098], 0xfaf2e2] : [[0xffb090, 0xe8705c, 0xa84450], 0xfff0c0];
  for (let y = 0; y < foot - T; y++) { const n = Math.round(w / 2 - 5 + Math.sqrt(y / (foot - T)) * 8); s.rect(L + w / 2 - n, T + y, n * 2, 1, (x) => (y > foot - T - 5 ? (y === foot - T - 5 ? 0xffffff : b as number) : y % 5 === 4 ? (a as number[])[2] : (a as number[])[y < 3 ? 0 : x > L + w * 0.75 ? 2 : 1])); } s.rect(L + 4, T, w - 8, 2, OAK[3]);
}
/** The lifeguards' stand. */
function watch({ s, w, T, foot }: Pad) {
  for (const x of [L + 4, L + w - 9]) { s.rect(x, T + 7, 5, foot - T - 7, (i) => [0xffffff, 0xfaf2e2, 0xf4ead8, 0xd4c4cc, 0xb4a4bc][i - x]); } s.line(L + 7, T + 12, L + w - 8, foot - 6, 0xe4d8dc, 2); s.line(L + w - 8, T + 12, L + 7, foot - 6, 0xd4c4cc, 2);
  s.rect(L, T, w, 7, (x, y) => (y === T ? 0xffffff : y > T + 5 ? 0xa83c44 : (x - L) % 9 === 0 ? 0xb84450 : 0xe85c54));
  const cx = L + w / 2; s.rect(cx - 9, T + 11, 19, 15, 0xfaf2e2); s.rect(cx - 9, T + 25, 19, 1, 0xb4a4bc); s.rect(cx - 1, T + 13, 3, 11, 0xe85c54); s.rect(cx - 5, T + 17, 11, 3, 0xe85c54);
}
function castle({ s, w, T, foot, seed }: Pad) {
  const sand = (x: number, y: number) => pick(SAND, 0.12 + (x % 14) / 30 + (y - T) / 60 + (hash(x, y, seed) - 0.5) * 0.3);
  s.rect(L, T + 4, w, foot - T - 4, sand); s.rect(L, T, w, 4, (x, y) => ((x - L) % 8 < 6 || y > T + 2 ? sand(x, y - 2) : SAND[3])); for (const x of [L - 2, L + w - 8]) s.rect(x, T, 10, foot - T, (i, y) => mix(sand(i, y), i > x + 6 ? 0x8f6a4c : 0xffffff, i > x + 6 ? 0.3 : 0.12));
  s.rect(L + w / 2 - 4, foot - 10, 8, 10, 0x7a5448); s.rect(L + w / 2 - 2, foot - 12, 4, 2, 0x7a5448); for (const x of [L + 13, L + w - 16]) s.rect(x, T + 9, 3, 4, 0x8f6a4c);
}

/** Heights above the landing line, for whatever hangs or stands up. */
const PAINT: Partial<Record<PlatformKind, (p: Pad) => unknown>> = { luggage, counter, gallery, chandelier, trolley, cask, barTop, shelf, fan, parasol, lounger, glass, float, board, thatch, deck, vine, trunk, surf, hammock, boat, watch, castle };
const HANGS: Partial<Record<PlatformKind, number>> = { chandelier: 262, fan: 262, vine: 300 };

/** A platform of Cuba's own, or nothing if this kind looks the same everywhere. */
export function cubaPlatform(kind: PlatformKind, w: number, seed: number, up: number): PlatformArt | undefined {
  const make = PAINT[kind];
  if (kind === 'roof' || kind === 'awning') {
    // a row of ridge tiles, or a rolled cloth
    const s = new Surface(w + 16, 20), T = 9;
    s.rect(L - 2, T, w + 4, kind === 'roof' ? 6 : 5, (x, y) => (kind === 'roof' ? (x % 9 === 0 ? CLAY[0] : CLAY[y < T + 2 ? 4 : y < T + 4 ? 3 : 1]) : Math.floor(x / 6) & 1 ? [0xffffff, 0xfaf2e2, 0xf4ead8, 0xd4c4cc, 0xb4a4bc][y - T] : [0xf8a08c, 0xe87460, 0xd8604c, 0xb84a48, 0x8c3444][y - T]));
    s.outline(OUTLINE);
    return { img: s.toCanvas(), ox: L, top: T };
  }
  if (!make) return undefined;
  const T = Math.max(22, (HANGS[kind] ?? 0) - up), h = T + up + 3, s = new Surface(w + 16, Math.max(h, T + 34)), g = new Surface(w + 16, Math.max(h, T + 34));
  make({ s, g, w, up, seed, T, foot: T + up });
  s.outline(OUTLINE);
  const lit = kind === 'chandelier' || kind === 'fan';
  return { img: s.toCanvas(), glow: lit ? g.toCanvas() : undefined, ox: L, top: T };
}

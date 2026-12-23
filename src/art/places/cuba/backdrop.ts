import { LEVEL_WIDTH } from '../../../maps/level.ts';
import { CLAY, PALM, SEA_GREEN, puff } from '../../tools/materials.ts';
import { Surface, clamp, fbm, hash, lerp, mix, noise, pick, smooth } from '../../tools/surface.ts';

// What lies behind Cuba: the sea all the way along, round-topped hills inland, and a pastel town that thins out towards the beach.

export const PASTELS = [[0xf4a8a0, 0xd88088], [0x8fd8cc, 0x64b0b0], [0xf8dc8c, 0xdcb468], [0xa8c8f0, 0x7ca0d4], [0xf4c8a0, 0xd8a080], [0xc8b4e8, 0xa088c8]];

/** How much of the land behind is left at a point on the road: all of it at the resort, none at the beach. */
const land = (x: number) => 1 - smooth((x - 5900) / 1500);

/** The sea to the horizon, and the hills. f is the parallax factor. Row 190 is where it meets what is in front. */
export function sea(f: number, margin: number) {
  const w = LEVEL_WIDTH * f + margin * 2, s = new Surface(w, 230), horizon = 146;
  for (let x = 0; x < w; x++) {
    const road = (x - margin) / f, tall = lerp(0.16, 1, land(road)), i = x / 46, k = Math.floor(i), u = i - k;
    // steep sides and round tops, like the hills of Vinales
    const dome = (n: number, at: number) => { const v = Math.abs(at) / (0.62 + hash(n, 1, 401) * 0.3); return v < 1 ? (1 - v ** 3.2) * (26 + hash(n, 0, 401) * 46) : 0; };
    const h = Math.max(dome(k, u - 0.5), dome(k - 1, u + 0.5), dome(k + 1, u - 1.5)) * tall, top = Math.round(horizon - h - noise(x / 3, 0, 402) * 3 * tall);
    for (let y = top; y < 230; y++) {
      if (y < horizon) { s.set(x, y, mix(pick([0x9fd0a8, 0x7cb898, 0x5c9c8c, 0x4a8088], 0.2 + (y - top) / 80 + (fbm(x / 7, y / 6, 403) - 0.5) * 0.7), 0xb8e4ec, 0.34 + clamp((y - horizon + 14) / 30) * 0.3)); continue; }
      const d = y - horizon, glint = hash(Math.floor((x + d * 5) / (3 + d / 9)), y, 404) > 0.93 - d / 900;
      s.set(x, y, d < 1 ? 0xd0f4f4 : glint ? SEA_GREEN[1] : pick(SEA_GREEN, 0.72 - d / 130 + (noise(x / (6 + d / 3), y / 1.6, 405) - 0.5) * 0.26));
    }
  }
  // a few sails and one island far out
  for (let k = 0; k < 9; k++) { const x = margin + (k + hash(k, 0, 406)) * (w - margin) / 9; for (let j = 0; j < 9; j++) s.rect(x, horizon - 9 + j, 1 + (j >> 1), 1, 0xffffff); s.rect(x - 2, horizon, 8, 2, 0x7a5a6a); }
  return s.toCanvas();
}

/** Green slopes with a town on them, falling away to nothing where the beach begins. */
export function town(f: number, margin: number) {
  const w = LEVEL_WIDTH * f + margin * 2, s = new Surface(w, 170), roll = (x: number) => (20 + fbm(x / 88, 0, 412) * 50 + 34) * land((x - margin) / f) - 34, at = (x: number) => Math.round(130 - roll(x));
  for (let x = 0; x < w; x++) for (let y = at(x); y < 170; y++) s.set(x, y, pick([0xb4dc78, 0x90c468, 0x6cac5c, 0x4e9058, 0x3c7654], (y - at(x)) / 70 + fbm(x / 20, y / 6, 413) * 0.7 - 0.1));
  for (let k = 0; k < 90; k++) {
    const x = Math.round(margin + hash(k, 5, 417) * LEVEL_WIDTH * f), road = (x - margin) / f;
    if (road > 6300 || (road > 4900 && k % 4)) continue;
    const [lit, dark] = PASTELS[k % PASTELS.length], bw = 12 + Math.floor(hash(k, 6, 417) * 9), bh = 9 + Math.floor(hash(k, 7, 417) * 12), base = at(x) + 9 + Math.floor(hash(k, 8, 417) * 20);
    s.rect(x, base - bh, bw, bh, lit); s.rect(x + bw * 0.65, base - bh, bw * 0.35, bh, dark);
    for (let y = base - bh + 3; y < base - 3; y += 5) for (let i = 2; i < bw - 2; i += 4) s.rect(x + i, y, 2, 3, 0xffe59a);
    if (k & 1) for (let j = 0; j < 5; j++) s.rect(x - 1 + j, base - bh - j, bw + 2 - j * 2, 1, CLAY[j < 1 ? 1 : 3]); else s.rect(x - 1, base - bh - 1, bw + 2, 2, 0xffffff);
  }
  for (let k = 0; k < w / 5; k++) {
    // tiny palms
    const x = Math.round(hash(k, 0, 415) * w), road = (x - margin) / f; if (road > 6700) continue;
    const h = 8 + Math.floor(hash(k, 1, 415) * 9), base = at(x) + 3 + Math.floor(hash(k, 2, 415) * 22), c = hash(k, 3, 415) > 0.5 ? 0x3c7a50 : 0x2c6450;
    s.rect(x, base - h, 1, h, 0x9a7a68);
    for (const d of [-1, 1]) for (let i = 1; i < 6; i++) { s.rect(x + d * i, base - h - 2 + ((i * i) >> 3), 1, 2, c); if (i < 4) s.set(x + d * i, base - h - i, c); }
  }
  return s.toCanvas();
}

/** Big dark leaves sliding past close to the camera. */
export const leaves = () => [0, 1, 2, 3].map((k) => {
  const s = new Surface(170, 70);
  puff(s, Array.from({ length: 9 }, (_, i): [number, number, number] => [28 + i * 14, 66 - hash(i, k, 460) * 9, 9 + hash(i, k, 461) * 6]), [PALM[2], PALM[3], PALM[4], PALM[5], 0x16352f], k, 0.75);
  for (let i = 0; i < 9; i++) {
    const x0 = 26 + i * 14, a = -1.57 + (i - 4) * 0.2 + (hash(i, k, 462) - 0.5) * 0.5, long = 34 + hash(i, k, 463) * 20;
    for (let u = 0; u < 1; u += 0.02) {
      const x = x0 + Math.cos(a) * long * u + Math.sign(i - 3.9) * u * u * 16, y = 64 + Math.sin(a) * long * u + u * u * 13, n = Math.round(Math.sin(u * 3.1) * 5);
      for (let j = -n; j <= n; j++) s.set(x + j * 0.5, y + Math.abs(j) * 0.8, j === 0 ? PALM[2] : pick([PALM[3], PALM[4], PALM[5]], (j + n) / (n * 2 + 1) + (hash(i, j, k) - 0.5) * 0.3));
    }
  }
  return s.toCanvas();
});

/** The ground of the street behind, by zone, for the colour under it. */
const STREET = [0x9ac878, 0x9ac878, 0xa8cc80, 0xc8dca0, 0x5c9c58, 0xe8d098, 0xf0d8a0];
export const streetColour = (at: (i: number) => number) => STREET.reduce((c, next, i) => (i ? mix(c, next, at(i)) : c), STREET[0]);

import { OUTLINE } from '../tools/materials.ts';
import { Surface, clamp, hash, noise, pick } from '../tools/surface.ts';

const GLAZE = [0xffffff, 0xdff6ff, 0xb4e6fa, 0x86cbee, 0x5fa8da];

/** A sheet of ice over the road, thin at both ends. Its surface is 3 pixels down. */
export function icePatch(w: number, seed: number) {
  const s = new Surface(w, 14);
  for (let x = 0; x < w; x++) {
    const end = clamp(Math.min(x, w - 1 - x) / 11), deep = Math.round(2 + end ** 0.5 * (6 + noise(x / 9, 1, seed) * 3)), top = 3 - Math.round(end * 1.2);
    for (let y = top; y < 3 + deep; y++) {
      const shine = (x + y * 2 + Math.floor(hash(x >> 5, 0, seed) * 20)) % 31 < 4 || (x + y * 2) % 47 === 9;
      s.set(x, y, y === top ? GLAZE[0] : y >= 2 + deep ? GLAZE[4] : shine ? GLAZE[0] : pick(GLAZE, 0.3 + (y / 12) * 0.45 + (noise(x / 7, y / 2, seed) - 0.5) * 0.35));
    }
  }
  // hairline cracks
  for (let k = 0; k < w / 26; k++) { const x = 12 + hash(k, 3, seed) * (w - 26); s.line(x, 5, x + 5, 8, GLAZE[4]); s.line(x + 3, 7, x + 1, 10, GLAZE[4]); }
  return s.toCanvas();
}

/** All that is left at the counter: a singed hat on a little heap of ash. */
export function ashes() {
  const s = new Surface(26, 16);
  for (let x = 2; x < 24; x++) { const h = Math.round((1 - ((x - 13) / 11) ** 2) * 6 + hash(x, 1) * 1.5); for (let j = 0; j < h; j++) s.set(x, 14 - j, pick([0x8a86a4, 0x5f5a78, 0x453f5c, 0x352e4a], j / 7 < 0.4 ? 0.8 : 0.2 + hash(x, j) * 0.5)); }
  s.rect(7, 7, 12, 2, 0x5b3a2c); s.rect(9, 3, 8, 4, 0x7f4a34); s.rect(9, 3, 3, 4, 0x9f6242); s.rect(9, 6, 8, 1, 0xd0413c); s.rect(16, 3, 1, 2, 0xf0a048);
  s.outline(OUTLINE);
  return s.toCanvas();
}

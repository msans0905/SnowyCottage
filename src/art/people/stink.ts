import { drawText } from '../tools/font.ts';
import { OUTLINE, SNOW, puff } from '../tools/materials.ts';
import { Surface, clamp, hash, noise, pick } from '../tools/surface.ts';

// What comes with finishing last. Playful, like the rest of the village.

export const FILTH = [0xc08a4c, 0xa06c38, 0x7c4e2c, 0x593624, 0x40281f];
const CRUST = [0xb0a068, 0x8a7a4c, 0x665638, 0x4a3c2e, 0x352b27];
const GREEN = [0xe4f58a, 0xb4dc4e, 0x82b83a, 0x588c34];

/** One pile for a single last place, a bigger one for two in a row, and an old crusty one from then on. */
function pile(stage: 1 | 2 | 3) {
  const r = [6, 8, 10][stage - 1], tiers = stage === 1 ? 3 : 4, s = new Surface(r * 2 + 6, r * 2 + 5), cx = r + 3, floor = r * 2 + 2, old = stage === 3, pal = old ? CRUST : FILTH;
  let y = floor;
  for (let k = 0; k < tiers; k++) {
    // each coil sits on the one below, a little to one side
    const w = r * (1 - k / (tiers + 0.4)), h = Math.max(1.6, r * 0.36 * (1 - k * 0.12)), x0 = cx + (k % 2 ? 0.8 : -0.4) * (k ? 1 : 0), cy = y - h;
    for (let j = -Math.ceil(h); j <= h; j++) for (let i = -Math.ceil(w); i <= w; i++) {
      const u = i / w, v = j / h, rough = old ? (noise((x0 + i) / 1.7, (cy + j) / 1.7, 12) - 0.5) * 0.5 : 0;
      if (u * u * u * u + v * v > 1 + rough) continue;
      s.set(x0 + i, cy + j, pick(pal, clamp(0.36 + u * 0.3 + v * 0.42 + (noise((x0 + i) / 2, (cy + j) / 2, 3) - 0.5) * (old ? 0.7 : 0.25))));
    }
    y = cy - h + 1;
  }
  s.rect(cx, y - 1, 2, 2, pal[1]); s.set(cx + 1, y - 2, pal[0]);
  if (old) {
    // dried out: cracks, pale flakes and spots of mould
    for (const [x0, y0, x1, y1] of [[cx - 6, floor - 5, cx - 2, floor - 2], [cx + 2, floor - 7, cx + 6, floor - 3], [cx - 2, floor - 11, cx + 1, floor - 8]]) s.line(x0, y0, x1, y1, CRUST[4]);
    for (let i = 0; i < 26; i++) { const x = 3 + Math.floor(hash(i, 1, 9) * r * 2), at = 3 + Math.floor(hash(i, 2, 9) * (r * 2 - 1)); if (s.filled(x, at)) s.set(x, at, i % 3 ? 0xd8cc98 : 0x7ea04a); }
  } else { s.rect(cx - Math.round(r * 0.5), floor - Math.round(r * 0.6), 2, 1, 0xf0c890); s.set(cx - 1, y + 2, 0xf0c890); }
  s.outline(OUTLINE);
  return s.toCanvas();
}

/** A green waft, growing as it rises. */
function fume(r: number, seed: number) {
  const s = new Surface(r * 2 + 5, r * 2 + 4), c = r + 2;
  puff(s, [[c - r * 0.4, c + r * 0.2, r * 0.62], [c + r * 0.45, c, r * 0.55], [c, c - r * 0.4, r * 0.5]], GREEN, seed, 0.5);
  return s.toCanvas();
}

/** What the shopkeeper thinks of it. The tail points down at them. */
function pew(text: string) {
  const w = text.length * 6 + 10, s = new Surface(w, 22);
  for (let y = 1; y < 16; y++) { const cut = y < 2 || y > 14 ? 3 : y < 3 || y > 13 ? 1 : 0; s.rect(1 + cut, y, w - 2 - cut * 2, 1, y > 12 ? SNOW[3] : y > 10 ? SNOW[2] : SNOW[0]); }
  for (let k = 0; k < 4; k++) s.rect(w / 2 - 3, 16 + k, 5 - k, 1, SNOW[2]);
  s.outline(OUTLINE);
  const c = s.toCanvas();
  drawText(c.getContext('2d')!, text, w / 2, 5, 1, '#588c34', '#ffffff');
  return c;
}

export const paintStink = () => ({ piles: ([1, 2, 3] as const).map(pile), fumes: [2, 3, 4].map((r) => fume(r, r)), pew: pew('Pew!'), out: pew('Out!') });

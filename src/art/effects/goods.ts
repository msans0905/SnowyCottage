import type { Good } from '../../game/goods.ts';
import { OUTLINE } from '../tools/materials.ts';
import { Surface, hash, mix } from '../tools/surface.ts';

/** Each good's colours, light to dark: its icon, and the trim of the shop that sells it. */
export const GOOD_COLOURS: Record<Good, readonly [number, number, number, number]> = {
  jump: [0xc8ffa0, 0x7be05c, 0x3fae52, 0x226b48],
  snow: [0xf4fdff, 0xb4e6fa, 0x68b2de, 0x2f5a98],
  police: [0xcfe0ff, 0x5c8ce8, 0x2f54b0, 0x232c66],
  ghost: [0xf4f8ff, 0xc4d2fa, 0x8f9ae0, 0x4c4a94],
};

/** The picture that stands for a good: a green arrow pointing up, a snowflake, a little ghost or a police badge. r is half its size. */
export function goodIcon(good: Good, r: number) {
  const s = new Surface(r * 2 + 5, r * 2 + 5), c = r + 2, [lit, base, dark, deep] = GOOD_COLOURS[good];
  if (good === 'jump') for (let y = -r; y <= r; y++) {
    const w = y <= 0 ? y + r : Math.max(1, Math.round(r * 0.4));
    for (let x = -w; x <= w; x++) s.set(c + x, c + y, x === -w || y + r < 2 ? lit : x > w * 0.45 ? dark : base);
  } else if (good === 'snow') {
    // six arms, the slanted ones a little shorter, with barbs when there is room
    const arm = (dx: number, dy: number, n: number, c0: number) => { for (let i = 0; i <= n; i++) s.set(c + Math.round(dx * i), c + Math.round(dy * i), c0); };
    for (const [dx, dy, n, tone] of [[0.87, 0.5, r, dark], [0.87, -0.5, r, base], [-0.87, 0.5, r, base], [0, 1, r, base], [-0.87, -0.5, r, lit], [0, -1, r, lit]] as const) {
      arm(dx, dy, n, tone);
      if (r > 4) for (const side of [-1, 1]) {
        const x = c + dx * r * 0.58, y = c + dy * r * 0.58, bx = dx * 0.5 - dy * side * 0.87, by = dy * 0.5 + dx * side * 0.87, m = Math.max(1, Math.round(r * 0.36));
        for (let i = 1; i <= m; i++) s.set(Math.round(x + bx * i), Math.round(y + by * i), tone);
      }
    }
    s.rect(c - (r > 5 ? 1 : 0), c - (r > 5 ? 1 : 0), r > 5 ? 3 : 1, r > 5 ? 3 : 1, lit);
  } else if (good === 'police') {
    // a blue shield with a gold star
    for (let y = -r; y <= r; y++) {
      const w = Math.round(y < r * 0.2 ? r * 0.85 : r * 0.85 * (1 - ((y - r * 0.2) / (r * 0.85)) ** 2));
      for (let x = -w; x <= w; x++) s.set(c + x, c + y, x === -w || y === -r ? lit : x > w * 0.45 ? dark : base);
    }
    const n = Math.max(1, Math.round(r * 0.45));
    for (let k = -n; k <= n; k++) { const t = n - Math.abs(k); s.rect(c - (t >> 1), c - 1 + k, (t >> 1) * 2 + 1, 1, 0xf5bd3f); s.set(c + k, c - 1, 0xf5bd3f); }
    s.set(c, c - 1, 0xffffff);
  } else {
    const w = Math.round(r * 0.8);
    for (let y = -r; y <= r; y++) for (let x = -w; x <= w; x++) {
      if (y < -r + w && Math.hypot(x, y + r - w) > w + 0.3) continue;
      if (y > r - 2 && (x + w) % 4 > 1) continue;       // a wavy hem
      s.set(c + x, c + y, x < -w * 0.4 ? lit : x > w * 0.5 ? dark : base);
    }
    const e = Math.max(1, Math.round(r / 5));
    for (const x of [-e - 1, e + 1]) s.rect(c + x - (e >> 1), c - Math.round(r * 0.3), e, e + 1, deep);
    if (r > 5) s.rect(c - 1, c + 1, 2, 2, deep);
  }
  s.outline(r > 5 ? deep : OUTLINE);
  return s;
}

/** What comes down over the counter while a shop is shut: slats in its colours. */
export function shutter(good: Good) {
  const s = new Surface(52, 38), [lit, bright, mid, deep] = GOOD_COLOURS[good];
  for (let y = 0; y < 38; y++) for (let x = 0; x < 52; x++) {
    const j = y % 6, edge = x < 2 || x > 49;
    s.set(x, y, edge ? deep : j === 5 ? deep : mix(j === 0 ? bright : mid, OUTLINE, j === 4 ? 0.3 : hash(x >> 3, Math.floor(y / 6), 5) * 0.18));
  }
  s.rect(0, 35, 52, 3, deep); s.rect(0, 35, 52, 1, lit); s.rect(23, 36, 6, 2, lit);
  return s;
}

/** Copy one painting onto another. */
export function stamp(to: Surface, from: Surface, x: number, y: number) {
  for (let j = 0; j < from.h; j++) for (let i = 0; i < from.w; i++) if (from.filled(i, j)) to.set(x + i, y + j, from.at(i, j));
}

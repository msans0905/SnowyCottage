import { MAP, ROOMS, groundAt } from '../../../maps/level.ts';
import type { Sprite } from '../buildings.ts';
import { CLAY, MARBLE, OAK, OUTLINE, PLASTER, WOOD, planks, plaster } from '../../tools/materials.ts';
import { Surface, clamp, hash, mix, noise, pick } from '../../tools/surface.ts';

// The inside of the resort: walls, ceiling and roof as one long picture in pieces, with real holes for windows.

const TOP = -140, PIECE = 460, CEILING = -66, EAVE = -92;
const LOBBY = [130, 234, 590, 690, 838, 1130], BAR = [1296, 1534, 1772, 2250], ARCH = { half: 36, y: 62, foot: 142 };
const SCONCES = [58, 182, 300, 456, 640, 786, 890, 960, 1066, 1190, 1346, 1590, 1666, 1728, 1830, 1950, 2050, 2120];
const TEAL = [0x1f5458, 0x2c6c6c, 0x3c8680, 0x54a094], RED_WOOD = [0x3c1f2c, 0x542a30, 0x703a36, 0x8c4e40, 0xa8664c];

export function rooms(): { s: Sprite; x: number }[] {
  const all: { s: Sprite; x: number }[] = [];
  for (const r of ROOMS) for (let x0 = r.x; x0 < r.x + r.w; x0 += PIECE) {
    const last = x0 + PIECE >= r.x + r.w, w = Math.min(PIECE, r.x + r.w - x0) + (last ? 34 : 0), s = new Surface(w, 360), glow = new Surface(w, 360), lights: Sprite['lights'] = [], end = r.x + r.w, bar = MAP.zones[1].x;
    const wall = plaster(501, [...PLASTER.slice(2), 0xf8e4b4, 0xfcf0cc]), wood = planks(RED_WOOD, 502, 11), beam = planks(WOOD, 503, 9, false);
    for (let i = 0; i < w; i++) {
      const x = x0 + i, floor = groundAt(Math.min(x, end - 1)) - 7, dark = x >= bar, near = (dark ? BAR : LOBBY).find((c) => Math.abs(c - x) <= ARCH.half + 5), out = x >= end;
      for (let y = TOP; y < floor; y++) {
        const j = y - TOP;
        if (y < EAVE) {
          // clay tiles on the roof, seen from the front
          const row = Math.floor((y - TOP) / 7), v = (y - TOP) % 7, u = (x + row * 4) % 8;
          s.set(i, j, v === 6 ? CLAY[0] : pick(CLAY, 0.66 - Math.abs(u - 2) * 0.13 + (hash(Math.floor((x + row * 4) / 8), row, 504) - 0.5) * 0.3 - (v > 3 ? 0.1 : 0)));
          continue;
        }
        if (out) { if (y < EAVE + 5) s.set(i, j, WOOD[y === EAVE ? 3 : 1]); continue; }
        if (x > end - 17) { s.set(i, j, x === end - 1 ? MARBLE[0] : (y + 200) % 26 === 0 ? MARBLE[1] : pick(MARBLE, 0.8 - (x - end + 17) / 40 + (noise(x / 3, y / 5, 505) - 0.5) * 0.2)); continue; }
        if (y < CEILING) { s.set(i, j, x % 58 < 9 ? mix(beam(x, y), OUTLINE, 0.15) : mix(WOOD[1], 0x241c44, 0.45 + (CEILING - y) / 80)); continue; }
        if (y < CEILING + 9) { const v = y - CEILING; s.set(i, j, dark ? OAK[[4, 3, 2, 4, 3, 2, 1, 1, 0][v]] : [0xffffff, MARBLE[4], MARBLE[3], MARBLE[1], MARBLE[4], MARBLE[3], x % 6 < 3 ? MARBLE[2] : MARBLE[4], x % 6 < 3 ? MARBLE[1] : MARBLE[3], MARBLE[0]][v]); continue; }
        if (near !== undefined && y < ARCH.foot + 8) {
          const dx = x - near, dy = Math.min(0, y - ARCH.y), d = Math.hypot(dx, dy), reach = y > ARCH.y ? Math.abs(dx) : d;
          if (reach < ARCH.half - 1 && y < ARCH.foot) {
            // open to the garden, with bars, and louvred shutters folded back in the bar
            if (dark && Math.abs(dx) > ARCH.half - 12 && y > ARCH.y) { s.set(i, j, Math.abs(dx) === ARCH.half - 11 ? WOOD[0] : y % 4 === 0 ? TEAL[0] : TEAL[y % 4]); continue; }
            if (dx === 0 || y === ARCH.y || (y === ARCH.y + 40) || (dy < 0 && Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.7)) { s.set(i, j, dark ? OAK[2] : 0xf4ecdc); if (dx === 0) s.set(i, j, dark ? OAK[3] : 0xffffff); }
            continue;
          }
          if (reach < ARCH.half + 5 && y >= ARCH.y - ARCH.half - 5) { s.set(i, j, y >= ARCH.foot ? (y < ARCH.foot + 3 ? MARBLE[4] : MARBLE[1]) : dark ? OAK[dx + dy < -12 ? 3 : 1] : dx + dy < -12 ? 0xffffff : MARBLE[2]); continue; }
        }
        const low = floor - 34;
        if (y >= low) {
          // panelling along the bottom
          const v = y - low, u = x % 36, edge = u < 3 || u > 32 || v < 7 || v > 25;
          s.set(i, j, v < 2 ? (dark ? OAK[4] : 0xffffff) : v > 29 ? (dark ? WOOD[0] : MARBLE[1]) : dark ? mix(wood(x, y), OUTLINE, edge ? 0.1 : 0.3) : edge ? (u === 3 || v === 6 ? TEAL[3] : TEAL[2]) : TEAL[v === 7 || u === 4 ? 0 : 1]);
          continue;
        }
        const shade = clamp((CEILING + 40 - y) / 40) * 0.3;
        // the lobby has a painted band of diamonds under the ceiling
        const band = !dark && y > -40 && y < -26, dia = band && Math.abs(((x % 14) - 7)) + Math.abs(y + 33) < 6;
        s.set(i, j, mix(dark ? wood(x, y) : band ? (dia ? 0xd86c50 : TEAL[2]) : wall(x, y), 0x3a2450, dark ? 0.12 + shade : shade));
      }
    }
    for (const c of SCONCES) if (c > x0 + 6 && c < x0 + Math.min(w, PIECE) - 6) {
      const i = c - x0, j = 74 - TOP;
      s.rect(i - 1, j, 3, 9, 0xcd8a2c); s.rect(i - 4, j + 3, 9, 2, 0xe0b45a);
      for (const g of [s, glow]) { g.rect(i - 5, j - 5, 4, 8, 0xffe59a); g.rect(i + 2, j - 5, 4, 8, 0xffe59a); g.rect(i - 5, j - 5, 1, 8, 0xfff6d0); g.rect(i + 2, j - 5, 1, 8, 0xfff6d0); }
      lights.push({ x: i, y: j - 2 + TOP, r: 54 });
    }
    all.push({ x: x0, s: { img: s.toCanvas(), glow: glow.toCanvas(), ox: 0, oy: -TOP, lights } });
  }
  return all;
}

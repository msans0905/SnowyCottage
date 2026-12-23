import { BUILDINGS } from '../../maps/buildings.ts';
import type { MapId } from '../../maps/level.ts';
import { MAP_W, MAP_H } from '../../screen/select.ts';
import { OAK, OUTLINE, SAND, SEA_GREEN, SNOW, WOOD, icicles, inClimate, planks, snowCap } from '../tools/materials.ts';
import { Surface, clamp, fbm, hash, mix, noise, pick } from '../tools/surface.ts';
import { paintBuilding } from './buildings.ts';
import { cubaPlatform } from './cuba/platforms.ts';
import { palm } from './cuba/props.ts';
import { pine } from './props.ts';

// A picture of each map in a wooden frame, for choosing between them. Made from the same pieces as the maps.

const RIM = 6, W = MAP_W - RIM * 2, H = MAP_H - RIM * 2, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Bands of sky, dithered into each other. */
const sky = (s: Surface, ramp: number[], to: number) => s.rect(0, 0, W, to, (x, y) => { const v = (y / to) * (ramp.length - 1), i = Math.floor(v); return ramp[Math.min(ramp.length - 1, i + (v - i > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0))]; });

function card(warm: boolean, scene: (g: CanvasRenderingContext2D, s: Surface) => void) {
  const s = new Surface(W, H), out = document.createElement('canvas'), frame = new Surface(MAP_W, MAP_H + 12), back = document.createElement('canvas');
  out.width = MAP_W; out.height = MAP_H + 12; back.width = W; back.height = H;
  const g = back.getContext('2d')!, o = out.getContext('2d')!;
  scene(g, s);
  frame.rect(1, 7, MAP_W - 2, MAP_H - 2, planks(warm ? OAK : WOOD, 61, 7, false)); frame.rect(1, 7, MAP_W - 2, 1, OAK[4]); frame.rect(1, 7, 1, MAP_H - 2, OAK[4]);
  frame.rect(RIM - 1, RIM + 5, W + 2, H + 2, OUTLINE);
  frame.outline(OUTLINE);
  o.drawImage(frame.toCanvas(), 0, 0); o.drawImage(back, RIM, RIM + 6);
  if (!warm) { const cap = new Surface(MAP_W, MAP_H + 12); snowCap(cap, 0, MAP_W, 9, 6, 62); icicles(cap, 4, MAP_W - 4, () => MAP_H + 5, 6, 63); o.drawImage(cap.toCanvas(), 0, 0); }
  return out;
}

export function postcards(): Record<MapId, HTMLCanvasElement> {
  return {
    cottage: inClimate(false, () => card(false, (g, s) => {
      sky(s, [0x5688d2, 0x86aadc, 0xb8c4e0, 0xf0c8c0, 0xffd8a4], 74);
      for (let x = 0; x < W; x++) { const far = 40 - noise(x / 17, 0, 64) * 26 - noise(x / 5, 1, 64) * 6; for (let y = Math.round(far); y < H; y++) s.set(x, y, y - far < 12 ? (noise(x / 5, y / 5, 65) > 0.5 ? SNOW[1] : SNOW[3]) : 0x9db3dc); const near = 66 + noise(x / 24, 0, 66) * 9; for (let y = Math.round(near); y < H; y++) s.set(x, y, pick([SNOW[0], SNOW[1], SNOW[2], SNOW[3]], (y - near) / 44 + (fbm(x / 13, y / 4, 67) - 0.5) * 0.6)); }
      g.drawImage(s.toCanvas(), 0, 0);
      const cabin = paintBuilding(BUILDINGS.cabin), base = H - 8;
      for (const [x, h, n] of [[14, 74, 3], [134, 82, 5], [149, 60, 8]]) { const p = pine(h, n); g.drawImage(p.img, x - p.ox, base - 6 - p.oy); }
      g.drawImage(cabin.img, 22 - cabin.ox, base - cabin.oy); if (cabin.glow) { g.globalAlpha = 0.85; g.drawImage(cabin.glow, 22 - cabin.ox, base - cabin.oy); g.globalAlpha = 1; }
      g.fillStyle = '#ffffff'; for (let i = 0; i < 46; i++) g.fillRect(Math.floor(hash(i, 0, 68) * W), Math.floor(hash(i, 1, 68) * H), i % 5 ? 1 : 2, i % 5 ? 1 : 2);
    })),
    cuba: inClimate(true, () => card(true, (g, s) => {
      sky(s, [0x3aa4e0, 0x64c0ec, 0x94dcf0, 0xc8f0ec, 0xfff0c0], 52);
      for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (Math.hypot(x, y) < 10.4) s.set(118 + x, 18 + y, x + y < -2 ? 0xfffbe0 : 0xffe890);
      s.rect(0, 50, W, 26, (x, y) => (hash(Math.floor((x + y * 3) / 4), y, 69) > 0.9 ? 0xffffff : pick(SEA_GREEN, 0.62 - (y - 50) / 52 + (noise(x / 7, y / 1.5, 70) - 0.5) * 0.25)));
      for (let x = 0; x < W; x++) { const shore = 70 + noise(x / 30, 0, 71) * 9; for (let y = Math.round(shore); y < H; y++) s.set(x, y, y - shore < 2 ? 0xffffff : pick(SAND, 0.06 + clamp((y - shore) / 60) + (fbm(x / 13, y / 4, 72) - 0.5) * 0.4)); }
      for (let j = 0; j < 13; j++) s.rect(88, 37 + j, 1 + (j >> 1), 1, 0xffffff); s.rect(84, 50, 13, 2, mix(WOOD[2], 0xffffff, 0.1));
      g.drawImage(s.toCanvas(), 0, 0);
      const base = H - 9, put = (kind: 'parasol' | 'lounger' | 'castle', x: number, up: number, w: number, seed: number) => { const p = cubaPlatform(kind, w, seed, up)!; g.drawImage(p.img, x - p.ox, base - up - p.top); };
      const tall = palm(78, 14, 6), small = palm(58, -8, 9); g.drawImage(small.img, 142 - small.ox, base - 4 - small.oy); g.drawImage(tall.img, 24 - tall.ox, base - tall.oy);
      put('parasol', 74, 42, 46, 4); put('lounger', 80, 13, 36, 2); put('castle', 122, 14, 30, 3);
    })),
  };
}

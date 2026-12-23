import { goodIcon } from './goods.ts';
import { OUTLINE, SNOW } from '../tools/materials.ts';
import { drawText } from '../tools/font.ts';
import { ballFrames, hatFrames } from '../people/player.ts';
import { paintStink } from '../people/stink.ts';
import { Surface, clamp, noise, pick } from '../tools/surface.ts';

// Hits are snow, ice and sparks. No outline here: that is kept for racers and platforms.

/** Colours by punch power, light to dark: plain, red, purple. */
const SPARK = [[0xffffff, 0xffe59a, 0xffcf6b, 0xf0a048], [0xffffff, 0xffc0a0, 0xf4745c, 0xd0413c], [0xffffff, 0xe6c8ff, 0xb46cff, 0x8a48d8]];
const SWING = [[SNOW[0], SNOW[1], SNOW[2], 0x4a8bc4], [0xffe4d8, 0xffa890, 0xea6350, 0x96283a], [0xf4e6ff, 0xd8b0ff, 0xb46cff, 0x5a2e9c]];

/** A crescent of flung snow in front of a fist, facing right. */
function swoosh(power: number) {
  const pal = SWING[power];
  const s = new Surface(16, 20);
  for (let y = 0; y < 20; y++) {
    const v = (y - 9.5) / 9.5, out = Math.sqrt(1 - v * v) * 12, thick = (1 - v * v) * 6;
    if (thick < 1) continue;
    for (let x = Math.round(out - thick); x <= out; x++) s.set(x + 2, y, x > out - 1 ? pal[3] : pick([pal[2], pal[1], pal[0]], (x - out + thick) / thick));
  }
  return s;
}

/** A pointed star where a hit lands. */
function burst(r: number, power: number) {
  const s = new Surface(r * 2 + 3, r * 2 + 3), c = r + 1;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y), a = Math.atan2(y, x), edge = r * (0.5 + 0.5 * Math.abs(Math.cos(a * 4)) ** 2.2);
    if (d <= edge) s.set(c + x, c + y, pick(SPARK[power], d / (r * 0.95)));
  }
  return s;
}

/** Snow thrown up along the ground by a smash. */
function wave(w: number, h: number) {
  const s = new Surface(w * 2 + 1, h + 2);
  for (let x = -w; x <= w; x++) {
    const u = Math.abs(x) / w, up = Math.round(h * u ** 1.5 * (1 - u ** 8) * (x % 3 ? 1 : 0.6));
    for (let j = 0; j <= up; j++) s.set(w + x, h + 1 - j, j === up ? SNOW[4] : pick([SNOW[2], SNOW[1], SNOW[0]], j / Math.max(1, up)));
  }
  return s;
}

/** A glowing fist, drawn over the glove. */
function fist(r: number, power: number) {
  const s = new Surface(r * 2 + 3, r * 2 + 3), c = r + 1, pal = [SPARK[power][1], SPARK[power][2], SPARK[power][3], SWING[power][3]];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) < r + 0.4) s.set(c + x, c + y, pick(pal, 0.45 + (x + y * 1.3) / (r * 3.6)));
  s.set(c - 1, c - 1, 0xffffff);
  s.outline(OUTLINE);
  return s;
}

/** Big tailor's scissors, pointing right. The handles are at the left, in the fist. */
function scissors(open: boolean) {
  const s = new Surface(34, 21), cy = 10, spread = open ? 7 : 1;
  const steel = [0xffffff, 0xd8e4fa, 0xb4c8ee, 0x6c83bd];
  for (const d of [-1, 1]) {
    for (let x = 12; x < 32; x++) {
      const u = (x - 12) / 20, y = cy + d * spread * u, thick = Math.max(1, Math.round(3 * (1 - u * 0.8)));
      for (let k = 0; k < thick; k++) s.set(x, Math.round(y - thick / 2 + k + d * 0.6), steel[d < 0 ? k : Math.min(3, k + 1)]);
    }
    s.line(12, cy, 7, cy - d * 3, 0x96283a, 2);
    // finger rings
    for (let a = 0; a < 12; a++) s.rect(Math.round(4 + Math.cos(a / 2) * 3), Math.round(cy - d * 5 + Math.sin(a / 2) * 3), 2, 2, a % 3 ? 0xd0413c : 0xea6350);
  }
  s.rect(11, cy - 1, 2, 2, 0xf5bd3f);
  s.outline(OUTLINE);
  return s;
}

/** The word itself, in a bubble whose tail points back at the mouth. */
function huh(dir: 1 | -1) {
  const s = new Surface(38, 21);
  for (let y = 1; y < 17; y++) { const cut = y < 3 || y > 14 ? 3 : y < 4 || y > 13 ? 1 : 0; s.rect(5 + cut, y, 28 - cut * 2, 1, y > 13 ? SNOW[3] : y > 11 ? SNOW[2] : SNOW[0]); }
  for (let k = 0; k < 5; k++) s.rect(dir > 0 ? 1 + k : 32, 8 + k * 0.6, dir > 0 ? 6 : 5 - k, 1, SNOW[1]);
  s.outline(OUTLINE);
  const c = s.toCanvas();
  drawText(c.getContext('2d')!, 'Huh?', 19, 5, 1, '#8a48d8', '#ffffff');
  return c;
}

/** Backboard, rim and net, for a moment where a dunk lands. */
function hoop() {
  const s = new Surface(34, 36);
  s.rect(4, 1, 26, 17, (x, y) => (x < 6 || y < 3 || x > 27 || y > 15 ? 0xffffff : 0xb4d8f0)); s.rect(11, 6, 12, 1, 0xd0413c); s.rect(11, 6, 1, 8, 0xd0413c); s.rect(22, 6, 1, 8, 0xd0413c);
  s.rect(8, 18, 18, 2, 0xf07c2e); s.rect(8, 18, 18, 1, 0xffb050);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) if (x > y * 0.3 && x < 15 - y * 0.3 && ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0)) s.set(9 + x, 20 + y, y % 3 ? 0xffffff : 0xc8d4f0);
  return s;
}

/** Marks that float up: healing, and confusion. */
function plus() { const s = new Surface(7, 7); s.rect(2, 1, 3, 5, 0x86c264); s.rect(1, 2, 5, 3, 0x86c264); s.rect(3, 2, 1, 3, 0xe2f08a); s.rect(2, 3, 3, 1, 0xe2f08a); s.outline(0x33725f); return s; }

function star() {
  const s = new Surface(5, 5);
  s.rect(0, 2, 5, 1, 0xf0a048); s.rect(2, 0, 1, 5, 0xf0a048); s.rect(1, 1, 3, 3, 0xffd257); s.set(2, 2, 0xffffff);
  return s;
}

/** A thrown snowball, in two turns. */
function snowball(turn: number) {
  const s = new Surface(13, 13);
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y < 27) s.set(6 + x, 6 + y, (x * (turn ? 3 : 5) + y * 7 + 50) % 11 === 0 ? 0xb4c8ee : x + y < -2 ? 0xffffff : x + y > 3 ? 0x8ea6da : 0xd8e4fa);
  s.outline(0x3a66a2);
  return s;
}

/** The block of ice round someone frozen. See-through, so they show inside. */
function iceBlock(w: number, h: number) {
  const s = new Surface(w + 4, h + 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x), cut = Math.max(0, 5 - y) + Math.max(0, y - h + 4);
    if (e < cut) continue;
    const rim = e === cut || y === 0 || y === h - 1, shine = (x + y * 0.7) % 23 < 4 && x < w * 0.7;
    s.set(2 + x, 2 + y, rim ? (x < w / 2 || y === 0 ? 0xf4fdff : 0x4a8bc4) : shine ? 0xf4fdff : x > w * 0.72 ? 0x68b2de : 0x98d6f0, rim ? 255 : shine ? 130 : 62);
  }
  for (let x = 4; x < w; x++) if ((x * 7) % 5 < 3) s.set(2 + x, 2, 0xffffff);
  s.outline(0x3a66a2);
  return s;
}

const FLAME = [0xfff2b8, 0xffcf6b, 0xf0a048, 0xe87e34, 0xd0413c];
/** Flames licking upward, in a loop of six. Round ones stand behind a racer; the others fill a strip. */
/** loose: ragged underneath too, for flames that do not stand on the ground. */
function fire(w: number, h: number, seed: number, round: boolean, loose = false) {
  return Array.from({ length: 6 }, (_, k) => {
    const s = new Surface(w, h), a = k / 6 * Math.PI * 2;
    for (let x = 0; x < w; x++) {
      const u = Math.abs((x + 0.5) / w * 2 - 1), shape = round ? 1 - u ** 2.4 : 0.8, tall = h * shape * clamp(0.3 + noise(x / 2.8 + Math.cos(a) * 0.9, 4 + Math.sin(a) * 1.6, seed) * 0.95);
      for (let j = loose ? Math.round(h * (0.08 + u * 0.2 + noise(x / 2.2, 9 + k, seed + 2) * 0.32)) : 0; j < tall; j++) s.set(x, h - 1 - j, pick(FLAME, clamp(j / tall * 0.75 + (round ? u * 0.35 : 0) + (noise(x / 2, j / 3 - k, seed + 1) - 0.5) * 0.3)));
    }
    return s.toCanvas();
  });
}

/** The small flame beside a streak. */
function flameIcon(turn: number) {
  const s = new Surface(9, 12), rows = turn ? [1, 1, 2, 3, 5, 6, 7, 7, 5, 3] : [1, 2, 2, 4, 5, 7, 7, 7, 5, 3], lean = turn ? [1, 1, 0, 0, 0, 0, 0, 0, 0, 0] : [-1, -1, -1, 0, 0, 0, 0, 0, 0, 0];
  rows.forEach((n, y) => { for (let i = 0; i < n; i++) { const x = 4 - (n >> 1) + i + lean[y], core = Math.min(i, n - 1 - i) + (y - 4) * 0.4; s.set(x, y + 1, core > 3 ? FLAME[0] : core > 1.6 ? FLAME[1] : core > 0.4 ? FLAME[2] : FLAME[4]); } });
  return s.toCanvas();
}

export function paintEffects() {
  const powers = [0, 1, 2];
  return {
    // each by power, then by frame or direction
    swoosh: powers.map((n) => { const s = swoosh(n); return { right: s.toCanvas(), left: s.toCanvas(true) }; }),
    burst: powers.map((n) => [6, 10, 8].map((r) => burst(r + n * 3, n).toCanvas())),
    fist: powers.map((n) => [3, 4].map((r) => fist(r, n).toCanvas())),
    sparks: SPARK,
    wave: [wave(16, 9), wave(27, 12), wave(37, 8)].map((s) => s.toCanvas()),
    stink: paintStink(),
    star: star().toCanvas(),
    blaze: fire(34, 40, 5, true), embers: fire(46, 17, 7, false), flames: fire(34, 24, 9, false), crown: fire(34, 40, 11, true, true), flame: [flameIcon(0), flameIcon(1)],
    scissors: [true, false].map((open) => { const s = scissors(open); return { right: s.toCanvas(), left: s.toCanvas(true) }; }),
    huh: { right: huh(1), left: huh(-1) },
    hat: hatFrames(),
    ball: ballFrames(),
    hoop: hoop().toCanvas(),
    plus: plus().toCanvas(),
    goods: { jump: goodIcon('jump', 4).toCanvas(), ghost: goodIcon('ghost', 4).toCanvas(), snow: goodIcon('snow', 4).toCanvas(), police: goodIcon('police', 4).toCanvas() },
    snowball: [0, 1].map((n) => snowball(n).toCanvas()),
    ice: { small: iceBlock(28, 40).toCanvas(), big: iceBlock(38, 54).toCanvas() },
  };
}

import { OUTLINE } from '../tools/materials.ts';
import { Surface, hash } from '../tools/surface.ts';

// Jewca's slot machine, its five symbols, and Mass's falcons.

const disc = (s: Surface, cx: number, cy: number, rx: number, ry: number, c: number | ((x: number, y: number) => number)) => {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    if (((x - cx) / (rx + 0.3)) ** 2 + ((y - cy) / (ry + 0.3)) ** 2 <= 1) s.set(x, y, typeof c === 'number' ? c : c(x, y));
  }
};
/** Pixel lettering from rows of # marks. */
const letters = (s: Surface, rows: string[], x: number, y: number, size: number, c: (row: number) => number) =>
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') for (let k = 0; k < size; k++) s.rect(x + i * size, y + j * size + k, size, 1, c(j * size + k)); }));

const GOLD = [0xffe59a, 0xf5bd3f, 0xcd8a2c, 0x8f5328], BAND = [0xb84360, 0x8a2c4c], BLUE = [0x5c94cc, 0x3f6ea8], SLATE = 0x343a5c;

export const REEL_W = 40, REEL_H = 34;

/** A picture card, like the ones on a real reel: coloured frame, darker inside. */
function card(frame: readonly number[], back: readonly number[], seed: number) {
  const s = new Surface(REEL_W, REEL_H);
  s.rect(0, 0, REEL_W, REEL_H, (x, y) => (x < 1 || y < 1 ? frame[0] : x > REEL_W - 2 || y > REEL_H - 2 ? frame[2] : frame[1]));
  s.rect(3, 3, REEL_W - 6, REEL_H - 6, (x, y) => {
    const d = Math.hypot(x - 15, y - 12) / 26 + (hash(x, y, seed) - 0.5) * 0.12;
    return back[d < 0.35 ? 0 : d < 0.65 ? 1 : 2];
  });
  for (const x of [1, REEL_W - 5]) for (const y of [1, REEL_H - 5]) { s.rect(x, y, 4, 4, frame[0]); s.rect(x + 1, y + 1, 2, 2, frame[2]); }
  return s;
}

/** 1: "10%", carved from bone. */
function tenPercent() {
  const s = card([0x7d8fc4, 0x4f639c, 0x343a5c], [0x46507c, SLATE, 0x282c4c], 1);
  const text = ['.#..###..##..#', '##.##.##.##.##', '.#.##.##....#.', '.#.##.##...##.', '.#.##.##...#..', '.#.##.##.##.##', '###.###..#..##'];
  letters(s, text, 7, 11, 2, () => 0x5a4038);
  letters(s, text, 6, 10, 2, (r) => (r < 5 ? 0xf6efe2 : r < 10 ? 0xe0d2b4 : 0xc4b090));
  return s;
}

/** 2: the boy tipping his flat cap. */
function capBoy() {
  const s = card([0xa8c070, 0x6f8f48, 0x46602f], [0x3f9474, 0x246450, 0x173f3c], 2);
  const cx = 19;
  // green coat and red scarf
  s.rect(8, 26, 23, 5, 0x7c9444); s.rect(10, 25, 19, 1, 0x9cb45c); s.rect(26, 26, 5, 5, 0x5a7034); s.line(cx - 4, 27, cx - 6, 30, 0x5a7034);
  s.rect(cx - 6, 22, 13, 4, 0xb42c34); s.rect(cx - 6, 22, 13, 1, 0xd84a48); s.rect(cx + 1, 25, 4, 6, 0xb42c34); s.rect(cx + 4, 25, 1, 6, 0x7c1c2c);
  // face
  disc(s, cx, 16, 7, 7, 0xf6c6a0); s.rect(cx + 5, 13, 2, 7, 0xe0a080); s.rect(cx - 7, 12, 2, 4, 0xa4502f); s.rect(cx + 5, 11, 2, 3, 0xa4502f); s.rect(cx - 6, 11, 12, 2, 0xa4502f);
  for (const x of [cx - 4, cx + 2]) { s.rect(x, 14, 3, 3, 0xffffff); s.rect(x + 1, 14, 2, 3, 0x5a3428); s.set(x + 1, 14, 0xffffff); }
  s.set(cx, 18, 0xe0a080); s.rect(cx - 2, 20, 5, 1, 0x9c3c3c); s.rect(cx - 1, 20, 3, 1, 0xffffff); s.set(cx - 5, 18, 0xf09a88); s.set(cx + 4, 18, 0xf09a88);
  // cap, with the hand at its peak
  disc(s, cx - 1, 8, 9, 4, (x, y) => (y < 6 && x < cx + 2 ? 0x9a7098 : x > cx + 4 ? 0x553a5e : 0x76507a));
  s.rect(cx - 9, 10, 15, 2, 0x553a5e); s.rect(cx + 2, 11, 9, 2, 0x432c4c);
  s.rect(28, 9, 4, 5, 0xf6c6a0); s.rect(28, 9, 4, 1, 0xffdcc0); s.line(32, 14, 32, 25, 0x7c9444, 4); s.line(34, 14, 34, 25, 0x5a7034);
  return s;
}

/** 3: the writer with round glasses, a bow tie and a quill. */
function writer() {
  const s = card([0x8f9cf0, 0x5560c8, 0x343a90], [0x3558c8, 0x2338a0, 0x18206c], 3);
  const cx = 21;
  s.rect(9, 27, 25, 4, 0x2f8cb4); s.rect(11, 26, 21, 1, 0x55b4d6); s.rect(29, 27, 5, 4, 0x1f6488); s.rect(cx - 3, 26, 7, 5, 0xf1f6ff);
  // long face
  s.rect(cx - 6, 10, 13, 12, 0xf2b890); s.rect(cx - 5, 22, 11, 2, 0xf2b890); s.rect(cx - 3, 24, 7, 1, 0xd8947c); s.rect(cx + 5, 10, 2, 12, 0xd8947c);
  // swept hair and sideburns
  disc(s, cx, 8, 8, 4, (x, y) => (y < 7 && x < cx + 3 ? 0xa8553a : 0x7c3628)); s.rect(cx - 8, 8, 3, 11, 0x7c3628); s.rect(cx - 8, 8, 1, 9, 0xa8553a); s.rect(cx + 5, 8, 3, 5, 0x5a2420); s.line(cx - 4, 11, cx + 3, 9, 0x7c3628, 2);
  // glasses
  for (const x of [cx - 3, cx + 4]) { disc(s, x, 15, 3, 3, 0x46587c); disc(s, x, 15, 2, 2, 0xe4f0ff); s.rect(x, 15, 2, 2, 0x4a3040); }
  s.set(cx, 15, 0x46587c); s.set(cx + 1, 15, 0x46587c); s.rect(cx - 7, 14, 2, 1, 0x46587c);
  s.rect(cx, 18, 2, 2, 0xd8947c); s.rect(cx - 2, 22, 6, 1, 0x9c4848); s.set(cx + 4, 21, 0x9c4848);
  // bow tie
  s.rect(cx - 5, 25, 4, 4, OUTLINE); s.rect(cx + 2, 25, 4, 4, OUTLINE); s.rect(cx - 1, 26, 3, 2, 0x4a4268);
  // quill
  for (let k = 0; k < 15; k++) { const w = Math.min(3, 1 + (k >> 1), 1 + ((15 - k) >> 1)); s.rect(6 + k * 0.35 - w * 0.4, 13 + k, w + 1, 1, k % 4 ? 0xffffff : 0xb4c8ee); }
  s.line(6, 14, 12, 30, 0xb4c8ee);
  return s;
}

/** 4: the hooded reaper with his axe. */
function reaper() {
  const s = card([0xffd078, 0xd8923c, 0x8f5328], [0xffb040, 0xe8602c, 0x9a2c24], 4);
  const cx = 23;
  // axe behind
  s.line(10, 4, 10, 30, 0xb98246, 2); s.rect(10, 4, 1, 26, 0xdba865);
  for (let k = 0; k < 9; k++) { const w = 3 + Math.round(k < 5 ? k * 0.7 : (8 - k) * 0.7); s.rect(12, 5 + k, w, 1, k < 3 ? 0xe4ecfa : 0x9aa8c8); s.rect(12 + w - 1, 5 + k, 1, 1, 0xffffff); }
  s.rect(6, 6, 3, 5, 0x9aa8c8); s.rect(5, 7, 1, 3, 0xe4ecfa);
  // robe and hood, lit from the left
  for (let y = 4; y < 31; y++) {
    const w = y < 20 ? Math.sqrt(Math.max(0, 1 - ((y - 14) / 11) ** 2)) * 9 : 7 + (y - 19) * 0.6;
    for (let x = Math.round(cx - w); x <= cx + w; x++) if (x < REEL_W - 3) { const u = (x - cx) / w + (hash(x, y >> 2, 9) - 0.5) * 0.3; s.set(x, y, u < -0.5 ? 0xe8b0a0 : u < 0 ? 0xb490b0 : u < 0.55 ? 0x84709c : 0x584a74); }
  }
  // nothing inside but two glints
  disc(s, cx - 1, 16, 5, 7, 0x1c1636); s.rect(cx - 5, 9, 9, 1, 0xf4c8b0);
  s.rect(cx - 4, 15, 2, 1, 0xff7a4c); s.rect(cx + 1, 15, 2, 1, 0xff7a4c);
  // bony hand on the shaft
  for (let k = 0; k < 4; k++) { s.rect(7, 17 + k * 3, 7, 2, 0xf0dcb4); s.rect(12, 17 + k * 3, 2, 2, 0xb89878); s.set(9, 17 + k * 3, 0xffffff); }
  return s;
}

/** 5 for Jewca, the max win: a gold bauble with a candy-cane fuse, worth 1000X. */
function maxWin() {
  const s = card([0xffc0f0, 0xe060c8, 0x8a2c94], [0x8a48d8, 0x5a2e9c, 0x341a68], 5);
  const cx = 19, cy = 18;
  for (let k = 0; k < 12; k++) for (let r = 15; r < 24; r++) { const a = (k * Math.PI) / 6, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r); if (x > 3 && x < 36 && y > 3 && y < 30) s.set(x, y, 0xffe08f); }
  disc(s, cx, cy, 13, 12, 0x6c3a1c);
  disc(s, cx, cy, 12, 11, (x, y) => {
    const swirl = Math.sin((y - cy) * 0.75 + (x - cx) * 0.28 + ((x - cx) ** 2) * 0.012), side = (x - cx + y - cy) / 24;
    return swirl > 0.35 ? (side > 0.3 ? 0xf0a830 : 0xfff0a0) : side > 0.35 ? 0xb06a1c : side > -0.1 ? 0xe09a24 : 0xf8c840;
  });
  for (const [x, y, c] of [[13, 10, 0xe85fd0], [17, 9, 0x5fc86c], [22, 11, 0x5c94ec], [26, 13, 0xe85fd0], [11, 13, 0x5c94ec]]) s.rect(x, y, 2, 1, c);
  // cap and fuse
  s.rect(23, 5, 7, 4, 0xe09a24); s.rect(23, 5, 7, 1, 0xfff0a0); s.rect(29, 6, 1, 3, 0x8f5328);
  [[27, 4], [28, 3], [30, 3], [32, 4], [33, 6], [33, 8], [34, 10]].forEach(([x, y], i) => s.rect(x, y, 2, 2, i % 2 ? 0xe04050 : 0xffffff));
  const text = ['.##...####...####...####..##..##', '###..######.######.######.##..##', '.##..##..##.##..##.##..##.##..##', '.##..##..##.##..##.##..##..####.', '.##..##..##.##..##.##..##...##..', '.##..##..##.##..##.##..##...##..', '.##..##..##.##..##.##..##..####.', '.##..##..##.##..##.##..##.##..##', '####.######.######.######.##..##', '####..####...####...####..##..##'];
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2]]) letters(s, text, 4 + dx, 17 + dy, 1, () => 0x4a1468);
  letters(s, text, 4, 17, 1, (r) => (r < 4 ? 0xffffff : r < 7 ? 0xffc8f4 : 0xf080dc));
  return s;
}

/** 5 for anyone else, the min win: IKF, red and dripping. */
function minWin() {
  const s = card([0xa8485c, 0x6c2436, 0x3c1428], [0x4a2038, 0x34162c, 0x1c1028], 6);
  const text = ['###.#..#.####', '.#..#.#..#...', '.#..##...###.', '.#..##...#...', '.#..#.#..#...', '###.#..#.#...'];
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 2], [0, 2]]) letters(s, text, 7 + dx, 9 + dy, 2, () => 0x140c20);
  letters(s, text, 7, 9, 2, (r) => (r < 3 ? 0xff9a88 : r < 7 ? 0xe04848 : r < 10 ? 0xb42c3c : 0x8a2034));
  for (const [x, n] of [[9, 5], [16, 3], [21, 7], [26, 4]]) { s.rect(x, 21, 1, n, 0xb42c3c); s.rect(x - 1, 21 + n, 2, 2, 0xe04848); }
  return s;
}

/** A gold coin turning, like the one on the front of the machine. */
function coin(half: number) {
  const s = new Surface(13, 13);
  disc(s, 6, 6, half, 5, GOLD[2]); if (half > 1) { disc(s, 6, 6, half - 1, 4, GOLD[1]); s.rect(6 - half + 1, 4, 1, 4, GOLD[0]); }
  if (half > 3) { s.rect(5, 3, 3, 1, GOLD[3]); s.rect(5, 4, 1, 2, GOLD[3]); s.rect(5, 6, 3, 1, GOLD[3]); s.rect(7, 7, 1, 2, GOLD[3]); s.rect(5, 9, 3, 1, GOLD[3]); s.rect(6, 2, 1, 1, GOLD[3]); s.set(4, 3, 0xffffff); }
  else s.set(6, 3, GOLD[0]);
  s.outline(0x6c3a1c);
  return s;
}

export const PANEL_W = 92, PANEL_H = 84;
/** Where the reel shows through the panel. */
export const REEL_X = 22, REEL_Y = 28;

/** The square that comes up on screen: the front of the machine. */
function panel(pulled: boolean) {
  const s = new Surface(PANEL_W, PANEL_H), l = 4, w = 76;
  // red lamp, purple dome with gold spots
  s.rect(38, 1, 8, 4, 0xd0413c); s.rect(39, 1, 3, 2, 0xff8a78);
  for (let y = 4; y < 14; y++) { const cut = Math.round(((13 - y) / 10) ** 2 * 16); s.rect(l + 2 + cut, y, w - 4 - cut * 2, 1, y < 6 ? GOLD[1] : (x) => { const spot = Math.hypot(((x + 3) % 15) - 7, y - 10) < 2.6; return spot ? GOLD[1] : x < 32 ? 0xa078d0 : x < 60 ? 0x8a62bc : 0x6a4a9c; }); }
  // red band, for the bulbs
  s.rect(l, 13, w, 1, GOLD[0]); s.rect(l, 14, w, 8, (x, y) => BAND[y > 18 ? 1 : 0]); s.rect(l, 22, w, 1, GOLD[2]);
  // blue face in a gold case
  s.rect(l, 23, w, 44, (x) => (x < l + 2 ? GOLD[0] : x < l + 5 ? GOLD[1] : x > l + w - 3 ? GOLD[3] : x > l + w - 6 ? GOLD[2] : x < 42 ? BLUE[0] : BLUE[1]));
  s.rect(REEL_X - 4, REEL_Y - 4, REEL_W + 8, REEL_H + 8, (x, y) => (x < REEL_X - 2 || y < REEL_Y - 2 ? GOLD[0] : x > REEL_X + REEL_W + 1 || y > REEL_Y + REEL_H + 1 ? GOLD[3] : GOLD[2]));
  s.rect(REEL_X - 1, REEL_Y - 1, REEL_W + 2, REEL_H + 2, OUTLINE);
  // shelf with red buttons
  s.rect(l - 2, 67, w + 4, 13, (x, y) => (y < 69 ? GOLD[0] : y > 77 ? GOLD[3] : y > 74 ? GOLD[2] : GOLD[1]));
  for (let k = 0; k < 4; k++) { s.rect(l + 9 + k * 17, 71, 7, 4, 0x96283a); s.rect(l + 9 + k * 17, 70, 7, 3, 0xd0413c); s.rect(l + 10 + k * 17, 70, 3, 1, 0xff8a78); }
  // lever
  s.rect(80, 46, 5, 7, GOLD[2]); s.rect(80, 46, 5, 2, GOLD[0]);
  const top = pulled ? 62 : 30;
  s.line(86, 49, 86, top, 0xb4c0e0, 2); disc(s, 86, top, 3, 3, (x, y) => (x + y < 86 + top ? 0xffffff : 0xb4c0e0));
  s.outline(OUTLINE);
  return s;
}

/** The machine standing in the street, about as tall as a racer. It cannot be stood on, so its edge is dark red, not the racers' plum. */
function machine(pulled: boolean) {
  const s = new Surface(32, 44);
  s.rect(12, 1, 4, 2, 0xd0413c);
  for (let y = 3; y < 9; y++) { const cut = Math.round(((8 - y) / 6) ** 2 * 6); s.rect(3 + cut, y, 22 - cut * 2, 1, y < 4 ? GOLD[1] : (x) => ((x + y) % 6 < 2 ? GOLD[1] : 0x8a62bc)); }
  s.rect(2, 9, 24, 3, BAND[0]); for (let k = 0; k < 6; k++) s.rect(4 + k * 4, 10, 1, 1, GOLD[0]);
  s.rect(3, 12, 22, 14, (x) => (x < 5 ? GOLD[0] : x > 22 ? GOLD[2] : BLUE[x < 14 ? 0 : 1]));
  s.rect(7, 14, 14, 10, GOLD[1]); for (let k = 0; k < 3; k++) { s.rect(8 + k * 4, 15, 4, 8, SLATE); s.rect(9 + k * 4, 17, 2, 1, GOLD[0]); s.rect(10 + k * 4, 18, 1, 3, GOLD[1]); }
  s.rect(1, 26, 26, 4, (_, y) => (y < 27 ? GOLD[0] : GOLD[1])); for (let k = 0; k < 4; k++) s.rect(4 + k * 6, 27, 2, 2, 0xd0413c);
  s.rect(3, 30, 22, 12, (x) => BAND[x < 16 ? 0 : 1]); s.rect(3, 30, 1, 12, GOLD[1]); s.rect(24, 30, 1, 12, GOLD[2]); disc(s, 14, 36, 4, 4, GOLD[1]); disc(s, 14, 36, 3, 3, GOLD[0]); s.rect(14, 34, 1, 5, GOLD[2]);
  const top = pulled ? 24 : 12;
  s.line(28, 20, 28, top, 0xb4c0e0); s.rect(25, 19, 3, 3, GOLD[2]); s.rect(27, top - 1, 3, 3, 0xe4ecfa);
  s.outline(0x5a1e34);
  return s;
}

/** A falcon in the reference's black, red and white. Drawn along its body, so it can point any way. */
function falcon(turn: number, tip: [number, number], trail: [number, number]) {
  const s = new Surface(52, 48), cos = Math.cos(turn), sin = Math.sin(turn);
  const at = (x: number, y: number): [number, number] => [26 + x * cos - y * sin, 24 + x * sin + y * cos];
  const stroke = (x0: number, y0: number, x1: number, y1: number, c: number, t: number) => { const a = at(x0, y0), b = at(x1, y1); s.line(a[0], a[1], b[0], b[1], c, t); };
  const spot = (x: number, y: number, r: number, c: number) => { const [px, py] = at(x, y); disc(s, px, py, r, r, c); };
  const black = 0x241c38, red = 0xc02c40, white = 0xf1f6ff;
  // tail
  for (const d of [-3, 0, 3]) stroke(-6, 1, -17, d + 2, black, 3);
  stroke(-8, 1, -16, 2, red, 1);
  // body and head
  stroke(-6, 1, 8, 0, black, 7); stroke(8, -1, 12, -2, black, 6); stroke(-2, 4, 7, 3, white, 2);
  spot(12, -2, 3, black); stroke(11, 1, 14, 0, white, 2);
  stroke(4, -3, 11, -4, red, 1);
  stroke(15, -2, 19, -1, 0xf5bd3f, 2); stroke(19, 0, 19, 2, 0xcd8a2c, 1);
  const eye = at(13, -3); s.rect(eye[0], eye[1], 2, 1, 0xffffff);
  // wing: feathers fanned from the shoulder, each with a red blade in it
  for (let k = 0; k < 5; k++) {
    const u = k / 4, x = tip[0] + (trail[0] - tip[0]) * u, y = tip[1] + (trail[1] - tip[1]) * u, r = 5 - k * 2.6;
    if (k < 4) stroke(r + (x - r) * 0.45, -1 + (y + 1) * 0.45, x, y, white, 5);
    stroke(r, -1, x, y, black, 3);
    stroke(r + (x - r) * 0.35, -1 + (y + 1) * 0.35, r + (x - r) * 0.82, -1 + (y + 1) * 0.82, red, k < 3 ? 2 : 1);
  }
  s.outline(white); s.outline(0x8f9cc4);
  return s;
}

export function paintSlots() {
  const both = (s: Surface) => ({ right: s.toCanvas(), left: s.toCanvas(true) });
  return {
    /** The last one depends on whose reel it is. */
    symbols: [tenPercent(), capBoy(), writer(), reaper()].map((s) => s.toCanvas()),
    maxWin: maxWin().toCanvas(), minWin: minWin().toCanvas(),
    coin: [5, 3, 1, 3].map((n) => coin(n).toCanvas()),
    panel: [false, true].map((p) => panel(p).toCanvas()),
    machine: [false, true].map((p) => both(machine(p))),
    /** Wings up, level, down, level. */
    flap: ([[[-4, -20], [-14, -8]], [[-10, -12], [-15, -2]], [[-6, 17], [-14, 9]], [[-10, -12], [-15, -2]]] as [[number, number], [number, number]][]).map(([a, b]) => both(falcon(0, a, b))),
    /** Wings swept back, straight down and at a slant. */
    dive: [both(falcon(1.35, [-18, -9], [-16, -2])), both(falcon(0.75, [-18, -9], [-16, -2]))],
  };
}

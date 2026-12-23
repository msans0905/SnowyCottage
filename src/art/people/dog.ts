import type { DogPose } from '../../game/dog.ts';
import type { Sprite } from '../places/buildings.ts';
import { OUTLINE, SNOW, snowCap } from '../tools/materials.ts';
import { Surface, hash, mix, noise, pick } from '../tools/surface.ts';

// Muttley, after "References/Image References/MuttleyDog.png": a grinning rottweiler in a pirate's hat and coat.
// Scenery, so no outline all round him.

const FUR = [0x86667a, 0x5f4a5c, 0x463649, 0x33283c], TAN = [0xffbe80, 0xee9a56, 0xcc7440, 0x9a5236];
const HAT = [0x9a6a80, 0x744e66, 0x563a54, 0x3e2a44], GOLD = [0xffe69a, 0xe8b444, 0xa8742e];
const COAT = [0x5a9ad0, 0x3a74ae, 0x28568a, 0x1c3c68], RED = [0xe8584a, 0xb8343a, 0x7e2436], TONGUE = [0xffa8bc, 0xe8708e, 0xb84a70], NOSE = [0x8088b0, 0x454668, 0x2f2c4c], TEAR = [0xc8f0ff, 0x6fb4e8], SOOT = 0x2a2140;

const W = 60, H = 50, BASE = 45;

/** An oval, lit from the top left. */
function oval(s: Surface, cx: number, cy: number, rx: number, ry: number, ramp: number[]) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const u = (x - cx) / rx, v = (y - cy) / ry;
    if (u * u + v * v <= 1) s.set(x, y, pick(ramp, 0.42 + u * 0.24 + v * 0.36 + (hash(x, y, 5) - 0.5) * 0.12));
  }
}

/** cx, cy: the middle of the head. open: how far the tongue hangs. */
function head(s: Surface, cx: number, cy: number, eyes: 'open' | 'shut' | 'sad', open: number) {
  oval(s, cx, cy, 12.5, 9.5, FUR);
  oval(s, cx + 3, cy + 4, 10.5, 6.5, TAN);
  if (eyes === 'open') {
    // a grin from ear to ear
    for (let x = -9; x <= 12; x++) {
      const u = (x - 1.5) / 10.5, top = cy + 7 - Math.round(u * u * 7), deep = Math.abs(u) > 0.85 ? 1 : 3;
      for (let j = 0; j < deep; j++) s.set(cx + x, top + j, j === 0 && x % 3 === 0 ? SNOW[0] : j === deep - 1 && x % 3 === 1 && deep > 1 ? SNOW[1] : RED[2]);
    }
    for (let j = 0; j < 4 + open; j++) for (let i = 0; i < 5; i++) if (j < 3 + open || (i && i < 4)) s.set(cx + 5 + i, cy + 7 + j, i === 2 && j < 3 + open ? TONGUE[2] : i < 2 ? TONGUE[0] : TONGUE[1]);
  } else if (eyes === 'sad') {
    // the corners of his mouth turned down
    for (let x = -6; x <= 9; x++) { const u = (x - 1.5) / 7.5, y = cy + 6 + Math.round(u * u * 3); s.set(cx + x, y, RED[2]); if (Math.abs(u) < 0.8) s.set(cx + x, y + 1, TAN[2]); }
  } else { s.line(cx - 6, cy + 5, cx - 1, cy + 7, TAN[3]); s.line(cx - 1, cy + 7, cx + 10, cy + 6, TAN[3]); s.rect(cx + 8, cy + 7, 2, 2, TONGUE[1]); }
  oval(s, cx + 5.5, cy + 1.5, 4, 3, NOSE); s.rect(cx + 3, cy, 2, 1, NOSE[0]);
  for (const x of [cx - 2, cx + 7]) {
    if (eyes === 'open') { s.rect(x - 1, cy - 5, 4, 4, SNOW[0]); s.rect(x + 1, cy - 4, 2, 2, OUTLINE); s.rect(x - 1, cy - 6, 4, 1, TAN[1]); }
    else if (eyes === 'sad') {
      // looking up from under brows that rise in the middle, with a tear
      const out = x < cx ? 0 : 3, way = x < cx ? 1 : -1;
      s.rect(x - 1, cy - 5, 4, 5, SNOW[0]); s.rect(x, cy - 4, 2, 3, OUTLINE); s.set(x, cy - 4, SNOW[0]); s.rect(x - 1 + out, cy - 5, 1, 2, FUR[1]); s.rect(x - 1 + out + way, cy - 5, 1, 1, FUR[1]);
      s.line(x - 2 + (out ? 5 : 0), cy - 5, x + (out ? 0 : 2), cy - 7, TAN[0]);
      if (x < cx) { s.rect(x - 1, cy, 2, 2, TEAR[0]); s.rect(x - 1, cy + 2, 2, 1, TEAR[1]); }
    } else { s.rect(x - 1, cy - 2, 4, 1, OUTLINE); s.rect(x - 1, cy - 4, 4, 1, TAN[1]); }
  }
  // the hat: a red band, then two peaks with a dip between them, edged in gold, its corners drooping
  const by = cy - 7 + (eyes === 'shut' ? 2 : 0);
  for (let x = -18; x <= 18; x++) {
    const u = x / 18, low = by + Math.round(u * u * 5), dip = Math.max(0, 5 - Math.abs(x + 6) * 1.7), top = Math.round(by - 12 + u * u * 12 + dip + (x < -6 ? 2 : 0));
    if (Math.abs(x) < 12) s.rect(cx + x, low + 1, 1, 1, RED[x < 0 ? 0 : 1]);
    for (let y = top; y <= low; y++) s.set(cx + x, y, y <= top + 1 ? GOLD[y === top ? 0 : 1] : y === low ? GOLD[2] : pick(HAT, 0.3 + (x + 18) / 60 + (y - top) / 40 + (hash(x, y, 8) - 0.5) * 0.12));
  }
  const kx = cx + 2, ky = by - 7;
  s.line(kx - 1, ky + 3, kx + 6, ky + 6, SNOW[1]); s.line(kx + 6, ky + 3, kx - 1, ky + 6, SNOW[1]);
  s.rect(kx, ky - 1, 6, 4, SNOW[0]); s.rect(kx + 1, ky + 3, 4, 1, SNOW[0]); s.rect(kx + 1, ky + 1, 1, 1, OUTLINE); s.rect(kx + 4, ky + 1, 1, 1, OUTLINE);
}

const paw = (s: Surface, x: number, y: number) => { s.rect(x, y - 2, 6, 3, TAN[1]); s.rect(x, y - 2, 5, 1, TAN[0]); s.rect(x + 2, y, 1, 1, TAN[3]); s.rect(x + 4, y, 1, 1, TAN[3]); };

/** What lightning leaves: patches of soot, and hair and hat frazzled. */
function singe(s: Surface) {
  const keep: number[] = [SNOW[0], ...TEAR];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.filled(x, y) && !keep.includes(s.at(x, y))) {
    const n = noise(x / 6, y / 5, 77);
    if (n > 0.52) s.set(x, y, mix(s.at(x, y), SOOT, n > 0.66 ? 0.62 : 0.36));
  }
  for (let x = 3; x < W - 3; x += 3) {
    let y = 0; while (y < H && !s.filled(x, y)) y++;
    if (y > 3 && y < 34 && hash(x, 3, 78) > 0.45) s.line(x, y, x + (hash(x, 4, 78) > 0.5 ? 1 : -1), y - 2, FUR[2]);
  }
  return s;
}

function sit(beat: number, blink: boolean, sad = false) {
  const s = new Surface(W, H), cx = 29;
  s.line(cx - 13, BASE - 4, cx - (sad ? 23 : 20), BASE - (sad ? 1 : beat ? 13 : 8), FUR[1], 3);   // tail
  oval(s, cx - 10, BASE - 6, 7, 6.5, FUR); oval(s, cx + 11, BASE - 6, 6, 6.5, FUR);
  oval(s, cx, BASE - 11, 11.5, 11, COAT);
  s.rect(cx - 2, BASE - 15, 8, 14, TAN[1]); s.rect(cx - 2, BASE - 15, 2, 14, TAN[0]);
  for (const x of [cx - 4, cx + 6]) { s.rect(x, BASE - 16, 1, 15, GOLD[0]); for (let y = BASE - 12; y < BASE - 2; y += 4) s.rect(x + (x < cx ? -3 : 1), y, 3, 1, GOLD[1]); }
  for (const x of [cx - 10, cx + 7]) { s.rect(x, BASE - 11, 5, 10, FUR[1]); s.rect(x, BASE - 11, 1, 10, FUR[0]); s.rect(x + 4, BASE - 11, 1, 10, FUR[3]); s.rect(x - 1, BASE - 12, 7, 2, GOLD[1]); paw(s, x, BASE); }
  s.rect(cx - 10, BASE - 19, 21, 3, RED[1]); s.rect(cx - 10, BASE - 19, 14, 1, RED[0]); s.rect(cx, BASE - 14, 4, 3, GOLD[0]); s.rect(cx + 1, BASE - 13, 2, 1, GOLD[2]);
  head(s, cx, BASE - 25 + (sad ? 1 + beat : 0), sad ? 'sad' : 'open', beat);
  if (blink) for (const x of [cx - 2, cx + 7]) { s.rect(x - 1, BASE - 30, 4, 4, FUR[1]); s.rect(x - 1, BASE - 28, 4, 1, OUTLINE); }
  return s;
}

/** Flat out on the road, head up and grinning, or down on his paws. */
function down(asleep: boolean, beat: number, sad = false) {
  const s = new Surface(W, H), up = asleep && beat ? 1 : 0;
  s.line(8, BASE - 4, 2, BASE - (!asleep && !sad && beat ? 10 : 2), FUR[1], 3);
  oval(s, 21, BASE - 7 - up / 2, 16, 8 + up / 2, COAT);
  oval(s, 11, BASE - 6, 7.5, 6.5, FUR); paw(s, 12, BASE);
  for (let j = 0; j < 12; j++) s.set(21 + (j >> 2), BASE - 14 + j - up, GOLD[1]);
  s.rect(28, BASE - 4, 20, 4, FUR[1]); s.rect(28, BASE - 4, 20, 1, FUR[0]); paw(s, 46, BASE); paw(s, 38, BASE);
  const hy = asleep ? BASE - 11 : sad ? BASE - 12 + beat : BASE - 16;
  s.rect(26, hy + 6, 12, 4, RED[1]); s.rect(26, hy + 6, 9, 1, RED[0]);
  head(s, 38, hy, asleep ? 'shut' : sad ? 'sad' : 'open', beat - 1);
  return s;
}

/** Each pose, facing right and left, by frame. The last frame of sitting is a blink. The sad ones are for when lightning has struck him. */
export function paintDog(): Record<DogPose | 'sadSit' | 'sadLie', { right: Sprite[]; left: Sprite[] }> {
  const both = (frames: Surface[]) => {
    for (const s of frames) snowCap(s, 6, W - 8, BASE + 3, 2, 31);
    const as = (flip: boolean) => frames.map((s): Sprite => ({ img: s.toCanvas(flip), ox: W >> 1, oy: BASE, lights: [] }));
    return { right: as(false), left: as(true) };
  };
  return { sit: both([sit(0, false), sit(1, false), sit(0, true)]), lie: both([down(false, 0), down(false, 1)]), sleep: both([down(true, 0), down(true, 1)]),
    sadSit: both([0, 1].map((b) => singe(sit(b, false, true)))), sadLie: both([0, 1].map((b) => singe(down(false, b, true)))) };
}

import { OUTLINE } from './materials.ts';
import { Surface } from './surface.ts';

export type Pose = 'idle' | 'run' | 'rise' | 'fall' | 'cheer';
export const FRAMES: Record<Pose, number> = { idle: 4, run: 8, rise: 1, fall: 1, cheer: 2 };

const COAT = 0x2a8f8c, COAT_LIT = 0x3fb3a8, COAT_DARK = 0x1c6470, FUR = 0xf6efe2, FUR_DARK = 0xcfc3c0;
const SKIN = 0xf6c9a0, SKIN_DARK = 0xd99a78, HAT = 0xd0413c, HAT_LIT = 0xea6350, HAT_DARK = 0x96283a;
const SCARF = 0xf5bd3f, SCARF_DARK = 0xcd8a2c, BOOT = 0x6b3b34, BOOT_LIT = 0x8c5340, LEGS = 0x39406e, LEGS_DARK = 0x292d52;

export const PLAYER_W = 34, PLAYER_H = 40, PLAYER_FOOT = 37;

/** One frame, facing right. */
function frame(pose: Pose, i: number) {
  const s = new Surface(PLAYER_W, PLAYER_H), cx = 17, floor = PLAYER_FOOT;
  const phase = (i / FRAMES[pose]) * Math.PI * 2;
  let bob = 0, lean = 0;
  let feet: [number, number][] = [[-3, 0], [3, 0]];           // x offset, height off the floor
  let hands: [number, number][] = [[-6, 10], [6, 10]];         // x offset, height above the floor

  if (pose === 'idle') { bob = i === 1 || i === 2 ? 1 : 0; hands = [[-6, 10 - bob], [6, 10 - bob]]; }
  if (pose === 'run') {
    bob = Math.abs(Math.sin(phase)) > 0.6 ? -1 : 0; lean = 2;
    const foot = (a: number): [number, number] => [Math.cos(a) * 7, Math.max(0, Math.sin(a) * 5)];
    feet = [foot(phase), foot(phase + Math.PI)];
    hands = [[Math.cos(phase + Math.PI) * 7, 12 + Math.sin(phase) * 1.5], [Math.cos(phase) * 7 + 1, 12 - Math.sin(phase) * 1.5]];
  }
  if (pose === 'rise') { feet = [[-4, 0], [4, 5]]; hands = [[-7, 9], [7, 20]]; lean = 1; }
  if (pose === 'fall') { feet = [[-5, 3], [4, 1]]; hands = [[-9, 18], [9, 18]]; }
  if (pose === 'cheer') { bob = i ? -1 : 0; hands = [[-8, 26 + i], [8, 26 + i]]; }

  const hip = floor - 8 + bob, top = floor - 20 + bob;
  const limb = (x0: number, y0: number, x1: number, y1: number, c: number) => s.line(x0, y0, x1, y1, c, 3);
  const arm = ([hx, hy]: [number, number], back: boolean) => {
    const sx = cx + lean + (back ? -3 : 2), sy = top + 4;
    limb(sx, sy, cx + hx, floor - hy + bob, back ? COAT_DARK : COAT_LIT);
    s.rect(cx + hx - 1, floor - hy - 1 + bob, 3, 3, back ? HAT_DARK : HAT);
  };
  const leg = ([fx, fy]: [number, number], back: boolean) => {
    limb(cx + (back ? -2 : 2), hip, cx + fx, floor - 4 - fy, back ? LEGS_DARK : LEGS);
    s.rect(cx + fx - 2, floor - 4 - fy, 5, 4, BOOT); s.rect(cx + fx + 2, floor - 2 - fy, 2, 2, BOOT);
    s.rect(cx + fx - 2, floor - 5 - fy, 5, 1, back ? FUR_DARK : FUR);
    if (!back) s.rect(cx + fx - 1, floor - 3 - fy, 2, 1, BOOT_LIT);
  };

  arm(hands[0], true); leg(feet[0], true); leg(feet[1], false);
  // coat
  for (let y = top + 1; y <= hip + 1; y++) {
    const t = (y - top) / (hip - top), w = 4 + t * 1.8, x = cx + lean * (1 - t);
    s.rect(x - w, y, w * 2 + 1, 1, COAT); s.rect(x - w, y, 2, 1, COAT_DARK); s.rect(x + w - 2, y, 2, 1, COAT_LIT);
  }
  s.rect(cx - 6, hip + 1, 13, 2, FUR); s.rect(cx - 6, hip + 2, 5, 1, FUR_DARK);
  s.rect(cx + lean + 1, top + 5, 1, 2, SCARF); s.rect(cx + 2, top + 9, 1, 2, SCARF);
  // head
  const hx = cx + lean, hy = top - 9;
  s.rect(hx - 5, hy + 2, 11, 8, SKIN); s.rect(hx - 4, hy + 10, 9, 1, SKIN_DARK); s.rect(hx - 5, hy + 4, 3, 5, 0x7a4636); s.rect(hx - 3, hy + 4, 1, 2, 0x7a4636);
  s.rect(hx + 1, hy + 5, 2, 3, OUTLINE); s.rect(hx + 5, hy + 5, 1, 3, OUTLINE); s.set(hx + 1, hy + 5, 0xffffff);
  s.rect(hx + 3, hy + 8, 2, 1, pose === 'cheer' ? HAT_DARK : SKIN_DARK); s.set(hx, hy + 8, 0xf09a86);
  // hat, tipped back
  s.rect(hx - 5, hy - 3, 11, 4, HAT); s.rect(hx - 4, hy - 5, 8, 2, HAT); s.rect(hx - 6, hy - 6, 6, 2, HAT);
  s.rect(hx + 1, hy - 4, 3, 2, HAT_LIT); s.rect(hx - 5, hy - 2, 2, 3, HAT_DARK);
  s.rect(hx - 6, hy + 1, 13, 3, FUR); s.rect(hx - 6, hy + 3, 12, 1, FUR_DARK);
  s.rect(hx - 9, hy - 8, 4, 4, FUR); s.rect(hx - 9, hy - 5, 3, 1, FUR_DARK);
  // scarf knot
  s.rect(cx + lean - 5, top + 1, 11, 3, SCARF); s.rect(cx + lean - 5, top + 3, 10, 1, SCARF_DARK);
  arm(hands[1], false);
  s.outline(OUTLINE);
  return s;
}

export function paintPlayer() {
  const out = {} as Record<Pose, { right: HTMLCanvasElement; left: HTMLCanvasElement }[]>;
  for (const pose of Object.keys(FRAMES) as Pose[]) {
    out[pose] = Array.from({ length: FRAMES[pose] }, (_, i) => { const f = frame(pose, i); return { right: f.toCanvas(), left: f.toCanvas(true) }; });
  }
  return out;
}
export const SCARF_COLORS = ['#f5bd3f', '#cd8a2c', '#2a2140'] as const;

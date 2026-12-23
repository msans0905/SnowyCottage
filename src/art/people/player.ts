import { OUTFITS, lookOf, type Outfit, type SkinName, type HairStyle, type Look } from '../../game/characters.ts';
import { OUTLINE } from '../tools/materials.ts';
import { FILTH } from './stink.ts';
import { Surface, mix } from '../tools/surface.ts';

export type Pose = 'idle' | 'run' | 'rise' | 'fall' | 'cheer' | 'charge' | 'punch' | 'smash' | 'land' | 'dash' | 'hurt' | 'shout';
export const FRAMES: Record<Pose, number> = { idle: 4, run: 8, rise: 1, fall: 1, cheer: 2, charge: 8, punch: 3, smash: 2, land: 1, dash: 1, hurt: 1, shout: 2 };

/** Plax's. Base, lit, dark. */
export const BLACK_CAP = [0x34304e, 0x524c72, 0x221e38];
const BOOT = 0x6b3b34, BOOT_LIT = 0x8c5340;

/**
 * Hair seen from the side, facing right. Each row is 17 pixels, centred on the head.
 * # + - are hair base, lit and dark; C c D the cap, G its green brim, W white.
 */
const HAIR: Record<HairStyle, { top: number; rows: string[] }> = {
  curly: { top: -5, rows: [
    '.....++.+++.+....', '...+++#+##+##+...', '..++##+###+###+..', '..+#+###+##+###-.', '..##+##+###+##-#.', '.-###+###+###+##.',
    '.-##+###+##+##-#.', '..-####+-##-##.-.', '..-###-..#.......', '..-##-...........', '...-#............', '...--............'] },
  long: { top: -5, rows: [
    '....++.+++.++....', '...+##+##+##+#...', '..+##+###+##+##+.', '.+#+###+###+###-.', '.+##+##+##+###+#.', '.-###+###+###+#-.',
    '.-##+###+##+##-..', '.-+####-..#-#....', '.-##+#-...-......', '.-+##-...........', '.-##-............', '..-+-............', '...-.............'] },
  swept: { top: -5, rows: [
    '......+++++......', '....++##+###++...', '...+##+##+##+#+..', '..+##+##+##+###+.', '..#+###+##+####-.', '..-###########-..',
    '..-####-...--....', '..-###-..........', '..-##-...........', '...--............'] },
  mop: { top: -6, rows: [
    '.....+++++++.....', '...++##+####++...', '..+##+###+####+..', '.+##+###+##+###+.', '.+#+###+###+###-.', '.#+###+###+####-.', '.-####+###+###--.',
    '.-###########-#-.', '.-####-##-#.--...', '.-###-...........', '..-##-...........', '..--.............'] },
  spiky: { top: -7, rows: [
    '....+...+........', '.+..+#..+#..+....', '.+#.+#+.+#.+#....', '..+#+##+##+#.....', '+..+#######+.....', '.+#+##+####+#....', '..+########+##...',
    '-+##########-....', '..-#####-##-.....', '...-###-.........', '...-#-...........'] },
  cap: { top: -5, rows: [
    '......WWW........', '....cccCCCC......', '...ccCCCCCCCD....', '...cCCCCCCCCDD...', '..cCCCCCCCCCDcccc', '..CCCCCCCCCGGGGGC', '..DDDDDDDDGGGGGG.',
    '..-##-...........', '.-+#-............', '..-##-...........', '..-+-............', '...--............'] },
  // on backwards: brim behind, and hair through the gap over the strap
  backcap: { top: -5, rows: [
    '......cccCC......', '....cccCCCCCC....', '...ccCCCCCCWWC...', '..ccCCCCCCCDDCD..', '..cCCCCCCD++#+D..', '..CCCCCCCD+##+D..', '..CCCCCCCccccccD.',
    '...DDDDDDDDDDDD..', '...-+##-.........', '...-#+-..........', '...-#-...........'] },
  fringe: { top: -5, rows: [
    '.....+++.+++.....', '...+##+##+##++...', '..+##+###+##+#+..', '..+#+###+##+###+.', '..##+##+###+###-.', '..-##+###+##+##-.',
    '..-###+##+##+##-.', '..-####+##+#-#-..', '..-###-.-#.-#....', '..-##-...........', '...-#............'] },
  // long waves down her back, parted off the forehead. Nothing on her head or behind her: it looked like ears and a tail
  flowing: { top: -5, rows: [
    '.....++++++......', '...++#+##+##+....', '..+##+###+##+#...', '..#+###+##+###-..', '.+##+##+###+##+-.', '.+#+###+##-.-##-.',
    '..+##+##-....-#..', '..#+##+-......#..', '..+##+#-......-..', '..#+##-..........', '.+#+##-..........', '.+##+#-..........',
    '.#+###-..........', '.+#+##-..........', '..+##+#-.........', '.+#+###-.........', '.#+##+#-.........', '..#+##+-.........',
    '.+#+##-..........', '.-##+#-..........', '..-+##-..........', '...-#-...........'] },
  // Mass's, pulled down over his ears: C c D brown wool, E the beige pattern
  beanie: { top: -6, rows: [
    '......ccccC......', '....ccCCCCCCD....', '...cCCCCCCCCCD...', '..cCECCCECCCECD..', '..cECECECECECED..', '..ECCCECCCECCCE..', '..cCCCCCCCCCCCD..',
    '.ccccccccccccccD.', '.CDCCDCCDCCDCCDD.', '..-###...........', '..-##-...........', '...-#............'] },
  // C c D straw, E the band
  straw: { top: -6, rows: [
    '......cccC.......', '.....cCCCCD......', '....cCCCCCCD.....', '....cCCCCCCD.....', '....EEEEEEEE.....', '.ccccCCCCCCCCDDD.', 'cCCCCCCCCCCCCCCDD', '..DDDDDDDDDDDDD..',
    '..-##-...........', '..-##-...........', '...-#............'] },
  sack: { top: -6, rows: [
    '......Y.Y.Y......', '.....Y.YYY.Y.....', '.......+#-.......', '......DDDDD......', '.....+####-......', '....+#######-....', '...+#########-...', '...+##-####-#-...'] },
  messy: { top: -6, rows: [
    '..+...++...+.....', '...++.+#++.+#+...', '.+.+##+##+##++.+.', '..+##+###+##+#+..', '.++#+###+##+###+.', '.+##+##+###+##-#.', '.-###+###+###+#-.',
    '..-#+###+##+##-#.', '.-####-+#-.#-....', '..-##-..#........', '.-##-............', '..-#-............'] },
};

/** The leading fist in each punch frame, and while charging: forward of the feet, height above them. */
export const FIST: Record<'charge' | 'punch', [number, number][]> = { charge: [[-8, 14]], punch: [[-8, 14], [13, 13], [8, 11]] };

export const PLAYER_W = 46, PLAYER_H = 40, PLAYER_FOOT = 37;

/** One frame, facing right. */
/** What a racer has lost: hair to the scissors, or the cap that was thrown. */
export interface Missing { bald: boolean; hatless: boolean; rhino?: number; hoops?: number; losses?: number; phone?: number; skates?: number; armless?: boolean; outfit?: Outfit }
const HIDE = [0x918eb4, 0xb4b2d0, 0x656288], HORN = [0xf6efe2, 0xd8c8b4];

/** Where the feet and hands go: x from the middle, height off the floor. */
function stance(pose: Pose, i: number) {
  const phase = (i / FRAMES[pose]) * Math.PI * 2;
  let bob = 0, lean = 0;
  let feet: [number, number][] = [[-3, 0], [3, 0]];           // x offset, height off the floor
  let hands: [number, number][] = [[-6, 10], [6, 10]];         // x offset, height above the floor

  if (pose === 'idle') { bob = i === 1 || i === 2 ? 1 : 0; hands = [[-6, 10 - bob], [6, 10 - bob]]; }
  if (pose === 'run' || pose === 'charge') {
    bob = Math.abs(Math.sin(phase)) > 0.6 ? -1 : 0; lean = 2;
    const foot = (a: number): [number, number] => [Math.cos(a) * 7, Math.max(0, Math.sin(a) * 5)];
    feet = [foot(phase), foot(phase + Math.PI)];
    hands = [[Math.cos(phase + Math.PI) * 7, 12 + Math.sin(phase) * 1.5], [Math.cos(phase) * 7 + 1, 12 - Math.sin(phase) * 1.5]];
  }
  if (pose === 'charge') { lean = 1; hands = [[4, 13], FIST.charge[0]]; }
  if (pose === 'rise') { feet = [[-4, 0], [4, 5]]; hands = [[-7, 9], [7, 20]]; lean = 1; }
  if (pose === 'fall') { feet = [[-5, 3], [4, 1]]; hands = [[-9, 18], [9, 18]]; }
  if (pose === 'cheer') { bob = i ? -1 : 0; hands = [[-8, 26 + i], [8, 26 + i]]; }

  if (pose === 'punch') {
    // wind up, hit, recover
    lean = [-1, 3, 1][i]; feet = i === 1 ? [[-6, 0], [5, 0]] : [[-4, 0], [4, 0]];
    hands = [([[-3, 12], [-7, 11], [-6, 10]] as [number, number][])[i], FIST.punch[i]];
  }
  if (pose === 'smash') { feet = i ? [[-6, 8], [4, 9]] : [[-4, 4], [4, 6]]; hands = i ? [[-4, 1], [5, 1]] : [[-6, 27], [6, 27]]; lean = i; }
  if (pose === 'land') { bob = 3; feet = [[-6, 0], [6, 0]]; hands = [[-9, 5], [9, 5]]; lean = 1; }
  if (pose === 'dash') { lean = 5; feet = [[-10, 3], [-5, 1]]; hands = [[-9, 13], [-6, 9]]; }
  if (pose === 'shout') { lean = i ? 4 : -2; feet = [[-5, 0], [4, 0]]; hands = i ? [[-9, 15], [-7, 8]] : [[-6, 12], [5, 14]]; }
  if (pose === 'hurt') { lean = -3; feet = [[-4, 0], [5, 3]]; hands = [[-9, 17], [7, 19]]; }
  return { bob, lean, feet, hands };
}

/** Seb's ultimate: a basketball star, well over a head taller than everyone, in gold and purple, number 23. Drawn at this size, never scaled. */
export const STAR = { w: 80, h: 72, foot: 66, size: 1.45 };
const STAR_SKIN = [0x8a5638, 0xa87048, 0x60382c], STAR_HAIR = [0x2a2030, 0x443650, 0x1c1636];
const GOLD = [0xf5bd3f, 0xffdc78, 0xcd8a2c], PURPLE = [0x6a3aa8, 0x8a5cc8, 0x482878], SHOE = [0xf1f6ff, 0xffffff, 0xb4c0e0];
const DIGITS = [['###.', '...#', '...#', '.##.', '#...', '####'], ['###.', '...#', '.##.', '...#', '...#', '###.']];

function starFrame(pose: Pose, i: number, bald: boolean) {
  const s = new Surface(STAR.w, STAR.h), cx = STAR.w >> 1, floor = STAR.foot, k = STAR.size;
  const base = stance(pose, i), bob = Math.round(base.bob * 1.5), lean = Math.round(base.lean * k);
  const big = (at: [number, number][]) => at.map(([x, y]): [number, number] => [Math.round(x * k), Math.round(y * k)]);
  const feet = big(base.feet), hands = big(base.hands);
  // the leading hand stays over the ball, and goes up with it for a dunk
  if (pose === 'idle' || pose === 'run') hands[1] = [15, 20];
  if (pose === 'fall') hands[1] = [14, 30];
  if (pose === 'smash' && !i) { hands[0] = [-11, 21]; hands[1] = [9, 46]; }
  const hip = floor - 16 + bob, top = floor - 31 + bob, [skin, lit, dark] = STAR_SKIN;

  const arm = ([hx, hy]: [number, number], back: boolean) => {
    const sx = cx + lean + (back ? -5 : 6), sy = top + 3, x = cx + hx, y = floor - hy + bob;
    // a slight bend at the elbow
    const ex = Math.round((sx + x) / 2 - 1), ey = Math.round((sy + y) / 2 + 1), c = back ? dark : skin;
    s.line(sx, sy, ex, ey, c, 5); s.line(ex, ey, x, y, c, 4);
    if (!back) s.line(sx - 1, sy - 1, ex - 1, ey - 1, lit, 1);
    s.rect(x - 2, y - 2, 4, 4, c); if (!back) s.rect(x - 2, y - 2, 2, 1, lit);
  };
  const leg = ([fx, fy]: [number, number], back: boolean) => {
    const hx = cx + (back ? -3 : 3), x = cx + fx, y = floor - 6 - fy, kx = Math.round(hx + (x - hx) * 0.6), ky = Math.round(hip + (y - hip) * 0.55), n = back ? 2 : 0;
    s.line(kx, ky, x, y, back ? dark : skin, 4);
    s.line(hx, hip + 1, kx, ky, GOLD[n], 7); s.rect(kx - 3, ky + 3, 7, 1, PURPLE[n]);
    // white socks and high-tops, purple soles
    s.rect(x - 2, y - 1, 5, 2, SHOE[back ? 2 : 1]);
    s.rect(x - 3, y + 1, 6, 5, SHOE[n]); s.rect(x + 3, y + 3, 3, 3, SHOE[n]); s.rect(x - 3, y + 5, 9, 1, PURPLE[n]); s.rect(x - 3, y + 1, 6, 1, PURPLE[n]);
    s.line(x - 1, y + 4, x + 2, y + 2, PURPLE[back ? 2 : 1], 1);
  };

  arm(hands[0], true); leg(feet[0], true); leg(feet[1], false);
  // jersey, wide at the shoulders
  for (let y = top + 1; y <= hip + 1; y++) {
    const t = (y - top) / (hip - top), w = Math.round(7.6 - t * 1.2 - (y === top + 1 ? 2 : 0)), x = Math.round(cx + lean * (1 - t));
    s.rect(x - w, y, w * 2 + 1, 1, GOLD[0]); s.rect(x - w, y, 1, 1, GOLD[2]); s.rect(x - w + 1, y, 1, 1, PURPLE[0]); s.rect(x + w - 1, y, 2, 1, GOLD[1]);
  }
  s.rect(cx - 6, hip + 1, 13, 2, PURPLE[0]); s.rect(cx - 6, hip + 2, 13, 1, PURPLE[2]);
  const mid = Math.round(cx + lean * 0.45);
  DIGITS.forEach((d, n) => d.forEach((row, j) => [...row].forEach((ch, q) => { if (ch === '#') s.set(mid - 4 + n * 5 + q, top + 6 + j, PURPLE[2]); })));

  // neck and head
  const hx = cx + lean, hy = top - 12, hair = STAR_HAIR;
  s.rect(hx - 3, top - 1, 7, 3, dark); s.rect(hx - 4, top + 2, 9, 1, PURPLE[0]); s.rect(hx - 2, top + 3, 5, 1, PURPLE[0]);
  s.rect(hx - 6, hy + 1, 13, 10, skin); s.rect(hx + 5, hy + 4, 1, 2, lit); s.rect(hx + 7, hy + 6, 1, 2, skin);
  if (bald) { s.rect(hx - 4, hy - 2, 9, 1, skin); s.rect(hx - 5, hy - 1, 11, 2, skin); s.rect(hx, hy - 1, 3, 1, 0xffffff); }
  else { s.rect(hx - 4, hy - 2, 9, 1, hair[1]); s.rect(hx - 5, hy - 1, 11, 1, hair[0]); s.rect(hx - 6, hy, 13, 1, hair[0]); s.rect(hx - 6, hy + 4, 3, 4, hair[0]); s.rect(hx - 6, hy + 4, 1, 5, hair[2]); }
  s.rect(hx - 6, hy + 1, 13, 3, SHOE[0]); s.rect(hx - 6, hy + 3, 13, 1, SHOE[2]); s.rect(hx + 1, hy + 1, 2, 2, PURPLE[0]);
  s.rect(hx - 3, hy + 6, 2, 2, dark);
  // eyes, beard, mouth
  s.rect(hx + 1, hy + 4, 3, 1, hair[0]); s.rect(hx + 5, hy + 4, 2, 1, hair[0]);
  if (pose === 'hurt') { s.rect(hx + 1, hy + 6, 2, 1, OUTLINE); s.rect(hx + 5, hy + 6, 2, 1, OUTLINE); }
  else { s.rect(hx + 1, hy + 5, 2, 3, OUTLINE); s.rect(hx + 5, hy + 5, 1, 3, OUTLINE); s.set(hx + 1, hy + 5, 0xffffff); }
  s.rect(hx - 4, hy + 8, 3, 4, hair[0]); s.rect(hx - 3, hy + 11, 10, 2, hair[0]); s.rect(hx + 1, hy + 8, 6, 1, hair[0]); s.rect(hx - 2, hy + 13, 8, 1, hair[2]);
  // mouth open with effort whenever he is working hard
  if (['charge', 'punch', 'smash', 'hurt', 'dash', 'cheer', 'land'].includes(pose)) { s.rect(hx + 2, hy + 9, 4, 2, 0x6c2436); s.rect(hx + 2, hy + 9, 4, 1, 0xffffff); }
  else s.rect(hx + 2, hy + 10, 4, 1, dark);
  arm(hands[1], false);
  s.outline(OUTLINE);
  return s;
}

/** Where Kai holds his phone: x from the middle and height off the floor, for its middle. Up by his face, except while he swings. */
export function phoneAt(pose: Pose, i: number): [number, number] {
  const { bob, lean } = stance(pose, i);
  return pose === 'hurt' ? [9, 21] : pose === 'smash' ? [10, 18] : [lean + 10, 19 - bob];
}
const CASE = [0x3a3f6e, 0x6470a8];

function frame(look: Look, pose: Pose, i: number, { bald, hatless, rhino, hoops, losses, phone, skates, armless }: Missing) {
  if (hoops) return starFrame(pose, i, bald);
  const { coat, trim, scarf, hair } = look, skin = rhino ? HIDE : look.skin, legs = rhino ? HIDE : look.legs;
  const s = new Surface(PLAYER_W, PLAYER_H), cx = PLAYER_W >> 1, floor = PLAYER_FOOT - (skates ? 2 : 0);   // up on the blades
  const { bob, feet, hands, ...stand } = stance(pose, i);
  let { lean } = stand;
  if (skates && pose === 'run') {
    // long pushes instead of steps: one foot glides while the other goes out behind
    const q = Math.floor((i * 4) / FRAMES.run), out: [number, number] = q & 1 ? [-10, 4] : [-5, 1], on: [number, number] = [q & 1 ? 2 : 3, 0];
    lean = q & 1 ? 4 : 3; feet[0] = q < 2 ? out : on; feet[1] = q < 2 ? on : out;
    hands[0] = q < 2 ? [8, 12] : [-9, 13]; hands[1] = q < 2 ? [-8, 13] : [9, 12];
  }
  if (skates && pose === 'dash') { feet[0] = [-11, 5]; feet[1] = [1, 0]; }
  const [phoneX, phoneY] = phoneAt(pose, i), swings = pose === 'punch' || pose === 'charge';
  if (phone) hands[swings ? 0 : 1] = [phoneX - 1, phoneY - 4 + bob];
  const hip = floor - 8 + bob, top = floor - 20 + bob;
  const open = look.front === 'suit' || look.front === 'jersey';
  if (open && pose === 'idle') hands[1] = [-1, hands[1][1]];
  const limb = (x0: number, y0: number, x1: number, y1: number, c: number) => s.line(x0, y0, x1, y1, c, 3);
  const arm = ([hx, hy]: [number, number], back: boolean) => {
    // an arm further back leaves the tie, or the number, in view
    const sx = cx + lean + (back ? -3 : open ? -1 : 2), sy = top + 4, sleeve = look.dress ? skin[back ? 2 : 0] : back ? coat[2] : coat[1];
    if (look.dress) {
      // slimmer, from a short red sleeve, so the dress shows behind it
      s.line(sx, sy, cx + hx, floor - hy + bob, sleeve, 2); s.rect(sx - 1, sy - 2, 3, 4, coat[back ? 2 : 0]); if (!back) s.rect(sx - 1, sy - 2, 3, 1, coat[1]);
    } else limb(sx, sy, cx + hx, floor - hy + bob, sleeve);
    s.rect(cx + hx - 1, floor - hy - 1 + bob, look.dress ? 2 : 3, look.dress ? 2 : 3, look.dress ? sleeve : look.smart ? skin[back ? 2 : 0] : back ? scarf[2] : scarf[0]);
    if (look.smart) s.rect(cx + hx - 1, floor - hy - 2 + bob, 3, 1, back ? 0xb4c0e0 : 0xf1f6ff);   // shirt cuffs
    if (look.front === 'jersey') { const x = Math.round((sx + cx + hx) / 2), y = Math.round((sy + floor - hy + bob) / 2); s.rect(x - 1, y - 1, 3, 1, back ? 0xb4c0e0 : 0xffffff); s.rect(x - 1, y, 3, 1, trim[0]); }
    if (look.dress && !back) s.set(cx + hx - 1, floor - hy - 1 + bob, 0xf5bd3f);   // a bracelet
  };
  const leg = ([fx, fy]: [number, number], back: boolean) => {
    limb(cx + (back ? -2 : 2), hip, cx + fx, floor - 4 - fy, back ? legs[2] : legs[0]);
    if (look.dress) {
      // heels with a strap and a bow
      const x = cx + fx, y = floor - fy;
      s.rect(x - 1, y - 4, 3, 3, back ? legs[2] : legs[0]); s.rect(x - 1, y - 4, 3, 1, trim[0]);
      s.rect(x - 1, y - 2, 5, 1, trim[0]); s.rect(x + 1, y - 1, 3, 1, trim[0]); s.rect(x - 1, y - 1, 1, 1, trim[2]); s.rect(x + 1, y - 3, 2, 1, trim[1]);
      return;
    }
    if (skates) {
      // white boots with laces, on steel blades that curl up at the toe
      const x = cx + fx, y = floor - fy, [white, steel] = back ? [0xb4c0e0, 0x7d8fc4] : [0xf1f6ff, 0xb4c8ee];
      s.rect(x - 2, y - 5, 5, 5, white); s.rect(x + 2, y - 2, 2, 2, white); s.rect(x - 2, y - 5, 5, 1, trim[back ? 2 : 0]); s.rect(x - 2, y - 1, 6, 1, back ? 0x7d8fc4 : 0xb4c0e0);
      if (!back) { s.set(x + 1, y - 4, trim[0]); s.set(x + 2, y - 3, trim[0]); }
      s.set(x - 1, y, steel); s.set(x + 2, y, steel); s.rect(x - 3, y + 1, 7, 1, back ? steel : 0xffffff); s.set(x + 4, y, back ? steel : 0xffffff);
      return;
    }
    const boot = rhino ? HIDE[2] : look.smart ? trim[2] : BOOT;
    s.rect(cx + fx - 2, floor - 4 - fy, 5, 4, boot); s.rect(cx + fx + 2, floor - 2 - fy, 2, 2, rhino ? HORN[0] : boot);
    if (rhino) { s.set(cx + fx, floor - 1 - fy, HORN[0]); return; }
    s.rect(cx + fx - 2, floor - 5 - fy, 5, 1, back ? trim[2] : trim[0]);
    if (!back) s.rect(cx + fx - 1, floor - 3 - fy, 2, 1, look.smart ? 0x8a80b0 : BOOT_LIT);
  };

  if (rhino && pose === 'run') lean = 4;
  if (rhino) { s.line(cx - 6, hip - 2, cx - 10, hip - 5, HIDE[2]); s.rect(cx - 11, hip - 7, 2, 2, hair[0]); }
  if (!armless) arm(hands[0], true);   // while they are stretched out, scene.ts draws them
  leg(feet[0], true); leg(feet[1], false);
  if (look.dress) {
    // a fitted top, and a skirt that flares out and swings behind her
    const swing = pose === 'run' || pose === 'dash' ? -1 : 0;
    s.rect(cx + lean - 3, top + 1, 7, 1, (x) => skin[x < cx + lean - 1 ? 2 : 0]);
    s.set(cx + lean + 2, top + 1, 0xf5bd3f);   // necklace
    for (let y = top + 2; y <= hip + 3; y++) {
      const t = (y - top) / (hip - top), waist = 7, w = y < top + waist ? 4 - Math.max(0, y - top - 4) * 0.4 : 3 + (y - top - waist) * 0.72, x = Math.round(cx + lean * Math.max(0, 1 - t) + (y > top + waist ? swing : 0)), n = Math.round(w);
      s.rect(x - n, y, n * 2 + 1, 1, coat[0]); s.rect(x - n, y, Math.max(1, n >> 1), 1, coat[2]); s.rect(x + n - 1, y, 2, 1, coat[1]);
      if (y > top + waist + 1) { s.set(x - 1, y, coat[2]); s.set(x + 2, y, coat[2]); s.set(x + 1, y, coat[1]); }   // folds
    }
    s.rect(cx + lean * 0.4 - 3, top + 7, 7, 1, coat[2]);
  } else {
  // coat
  for (let y = top + 1; y <= hip + 1; y++) {
    const t = (y - top) / (hip - top), w = 4 + t * 1.8, x = cx + lean * (1 - t);
    const white = look.front === 'stripes' && (y - top) % 5 > 2;
    s.rect(x - w, y, w * 2 + 1, 1, white ? 0xf6efe2 : coat[0]); s.rect(x - w, y, 2, 1, white ? 0xcfc3c0 : coat[2]); s.rect(x + w - 2, y, 2, 1, white ? 0xffffff : coat[1]);
  }
  s.rect(cx - 6, hip + 1, 13, 2, trim[0]); s.rect(cx - 6, hip + 2, 5, 1, trim[2]);
  }
  if (losses && !rhino) {
    // an accident: a sagging, stained seat, and some of it down the leg
    s.rect(cx - 8, hip - 1, 4, 5, FILTH[2]); s.rect(cx - 9, hip, 1, 3, FILTH[2]); s.rect(cx - 8, hip - 1, 2, 2, FILTH[0]); s.rect(cx - 6, hip + 1, 4, 3, FILTH[1]);
    s.rect(cx - 7, hip + 4, 3, 1, FILTH[3]); s.rect(cx - 4, hip + 4, 1, 2, FILTH[2]);
  }
  const px = cx + lean;
  if (look.front === 'buttons') { s.rect(px + 1, top + 5, 1, 2, coat[2]); s.rect(cx + 2, top + 9, 1, 2, coat[2]); }
  if (look.front === 'emblem') { s.rect(px + 2, top + 5, 2, 3, 0xffffff); s.set(px + 1, top + 6, 0xffffff); }
  if (look.front === 'scribble') { s.rect(px - 1, top + 6, 2, 1, OUTLINE); s.rect(px + 2, top + 6, 2, 1, OUTLINE); s.rect(px, top + 8, 3, 1, OUTLINE); }
  if (look.front === 'splash') { s.rect(px, top + 7, 2, 2, scarf[1]); s.set(px + 3, top + 6, scarf[0]); s.set(px + 2, top + 10, scarf[0]); }
  if (look.front === 'tie') { s.rect(px, top + 4, 4, 5, 0xf1f6ff); s.rect(px + 1, top + 4, 2, 7, scarf[0]); }
  if (look.front === 'tee') { s.rect(px, top + 4, 4, 8, 0x232a58); s.rect(px, top + 4, 1, 8, coat[1]); s.set(px + 4, top + 7, 0xb4c0e0); }
  if (look.front === 'suit') {
    // white shirt and red tie between the lapels, a button, and a handkerchief
    for (let y = 0; y < 7; y++) { const w = 5 - (y * 0.6 | 0); s.rect(px + 1, top + 1 + y, w, 1, 0xf1f6ff); s.set(px, top + 1 + y, coat[1]); s.set(px + 1 + w, top + 1 + y, coat[1]); }
    s.rect(px + 2, top + 1, 3, 2, scarf[0]); s.rect(px + 3, top + 3, 2, 5, scarf[0]); s.rect(px + 3, top + 3, 1, 5, scarf[1]); s.set(px + 3, top + 8, scarf[2]);
    s.set(cx + 3, top + 10, 0x8a80b0); s.rect(px - 3, top + 5, 2, 1, 0xf1f6ff);
  }
  if (look.front === 'jersey') {
    // a white 7 edged in black, and a white line above the hem
    s.rect(px + 1, top + 4, 5, 7, trim[0]); s.rect(px + 1, top + 5, 4, 1, 0xffffff); s.rect(px + 4, top + 6, 1, 1, 0xffffff); s.rect(px + 3, top + 7, 1, 1, 0xffffff); s.rect(px + 2, top + 8, 1, 2, 0xffffff);
    s.rect(cx - 6, hip, 13, 1, 0xffffff);
  }
  if (look.front === 'target') { s.rect(px - 2, top + 4, 5, 5, 0xf6efe2); s.rect(px - 1, top + 5, 3, 3, 0xd0413c); s.set(px, top + 6, 0xf6efe2); }
  // head
  // over a phone, his chin is on his chest
  const hx = cx + lean + (phone ? 1 : 0), hy = top - (phone ? 8 : 9);
  s.rect(hx - 5, hy + 1, 11, 9, skin[0]); s.rect(hx - 4, hy + 10, 9, 1, skin[2]);
  if (look.pointed) for (let k = 0; k < 5; k++) s.rect(hx + 6 + k, hy + 2 + k * 0.7, 1, 7 - k * 1.5, k > 3 ? skin[2] : skin[0]);
  s.rect(hx - 3, hy + 5, 2, 2, skin[2]);
  if (look.beard === 'full') { s.rect(hx - 3, hy + 7, 2, 3, hair[0]); s.rect(hx - 1, hy + 9, 7, 1, hair[0]); s.rect(hx + 2, hy + 7, 4, 1, hair[0]); s.rect(hx - 3, hy + 10, 8, 1, hair[2]); }
  if (look.beard === 'stubble') { s.rect(hx - 3, hy + 8, 9, 2, mix(skin[0], hair[0], 0.3)); s.rect(hx - 3, hy + 10, 8, 1, mix(skin[2], hair[0], 0.45)); }
  if (look.beard === 'goatee') { s.rect(hx + 1, hy + 9, 4, 2, mix(skin[2], 0x3d2b3a, 0.7)); if (look.grin) s.rect(hx + 1, hy + 7, 4, 1, mix(skin[2], 0x3d2b3a, 0.6)); }
  s.rect(hx + 1, hy + 5, 2, 3, OUTLINE); s.rect(hx + 5, hy + 5, 1, 3, OUTLINE); s.set(hx + 1, hy + 5, 0xffffff);
  if (look.glasses !== undefined) {
    const g = look.glasses, lens = 0xd8e4fa;
    s.rect(hx, hy + 4, 7, 5, g); s.rect(hx - 3, hy + 5, 3, 1, g);
    s.rect(hx + 1, hy + 5, 2, 3, lens); s.rect(hx + 5, hy + 5, 1, 3, lens); s.rect(hx + 2, hy + 6, 1, 2, OUTLINE); s.set(hx + 5, hy + 7, OUTLINE);
    s.rect(hx + 4, hy + 6, 1, 3, skin[0]); s.set(hx + 3, hy + 8, skin[0]);
  }
  if (look.grin || pose === 'cheer') { s.rect(hx + 1, hy + 9, 4, 1, 0xffffff); s.set(hx, hy + 9, skin[2]); }
  else s.rect(hx + 3, hy + (look.glasses === undefined ? 8 : 9), 2, 1, skin[2]);
  if (look.glasses === undefined && look.beard !== 'full') s.set(hx, hy + 8, mix(skin[0], 0xe86a5c, 0.4));
  if (phone && pose !== 'hurt') {
    // eyes down, wide open, and his face lit by the screen
    s.rect(hx + 3, hy + 3, 3, 7, mix(skin[0], 0xa8e4ff, 0.45)); s.rect(hx + 1, hy + 4, 5, 2, skin[0]); s.rect(hx + 1, hy + 5, 2, 1, skin[2]); s.rect(hx + 5, hy + 5, 1, 1, skin[2]);
    s.rect(hx + 1, hy + 6, 3, 3, 0xffffff); s.rect(hx + 2, hy + 7, 2, 2, OUTLINE); s.rect(hx + 5, hy + 6, 1, 3, OUTLINE);
  }
  if (look.dress) { s.set(hx, hy + 4, OUTLINE); s.set(hx + 6, hy + 4, OUTLINE); s.rect(hx + 1, hy + 10, 4, 1, 0xd8606c); }   // lashes and lips
  if (pose === 'hurt') { s.rect(hx + 1, hy + 5, 5, 3, skin[0]); s.rect(hx + 1, hy + 6, 2, 1, OUTLINE); s.rect(hx + 5, hy + 6, 1, 1, OUTLINE); }
  // hair
  const paint: Record<string, number> = { '#': hair[0], '+': hair[1], '-': hair[2], C: 0x2f62c0, c: 0x4f86dc, D: look.style === 'sack' ? scarf[0] : 0x24468c, G: 0x2c8a5c, W: 0xf1f6ff, Y: 0xf5bd3f };
  if (look.uniform) Object.assign(paint, { C: 0x2b3f86, c: 0x4f6cc0, D: 0x1f2c62, G: 0x211a33, W: 0x4f6cc0 });
  if (look.style === 'backcap') Object.assign(paint, { C: BLACK_CAP[0], c: BLACK_CAP[1], D: BLACK_CAP[2] });
  if (look.style === 'straw') Object.assign(paint, { C: 0xe4c074, c: 0xf8e0a0, D: 0xb48c48, E: look.scarf[0] });
  if (look.style === 'beanie') Object.assign(paint, { C: 0x7a4a30, c: 0x9c6844, D: 0x54301f, E: 0xe8d4a8 });
  const cap = look.style === 'cap', style = cap && hatless ? 'curly' : look.style;
  if (bald) {
    // a bare, shiny head
    s.rect(hx - 3, hy - 2, 7, 1, skin[0]); s.rect(hx - 4, hy - 1, 9, 1, skin[0]); s.rect(hx - 5, hy, 11, 2, skin[0]);
    s.rect(hx - 5, hy, 1, 8, skin[2]); s.rect(hx - 1, hy - 1, 4, 1, skin[1]); s.rect(hx, hy, 2, 1, 0xffffff);
  }
  // cut hair leaves a cap or a sack where it was
  const kept = look.style === 'sack' ? '#+-D' : cap && !hatless ? 'CcDGW' : look.style === 'backcap' ? 'CcDW' : look.style === 'beanie' || look.style === 'straw' ? 'CcDE' : '';
  // long hair trails behind anyone moving
  const trail = (j: number) => (style !== 'flowing' || (pose !== 'run' && pose !== 'dash' && pose !== 'rise') ? 0 : j > 17 ? 2 : j > 12 ? 1 : 0);
  HAIR[style].rows.forEach((row, j) => [...row].forEach((ch, k) => { if (ch !== '.' && (!bald || kept.includes(ch))) s.set(hx - 8 + k - trail(j), hy + HAIR[style].top + j, paint[ch]); }));
  // the brim of a cap worn backwards, out behind
  if (look.style === 'backcap') { s.rect(hx - 11, hy + 1, 6, 1, BLACK_CAP[1]); s.rect(hx - 12, hy + 2, 7, 1, BLACK_CAP[0]); s.rect(hx - 12, hy + 3, 4, 1, BLACK_CAP[2]); }
  if (look.uniform) { s.rect(hx + 1, hy - 3, 3, 3, 0xf5bd3f); s.set(hx + 1, hy - 3, 0xffdc78); s.set(hx + 2, hy - 2, 0xffffff); }
  if (pose === 'shout' && i) { s.rect(hx + 2, hy + 7, 3, 4, 0x6c2436); s.rect(hx + 2, hy + 7, 3, 1, 0xffffff); }
  if (rhino) {
    // a heavy head carried low, over whatever was there
    const y = hy + 1;
    for (let j = -8; j < 11; j++) for (let k = -10; k < 13; k++) if (hy + j < top + 1) s.data[((hy + j) * s.w + hx + k) * 4 + 3] = 0;
    s.rect(hx - 6, y, 12, 10, HIDE[0]); s.rect(hx - 5, y - 1, 9, 1, HIDE[1]); s.rect(hx - 6, y + 2, 2, 7, HIDE[2]); s.rect(hx - 4, y, 7, 2, HIDE[1]);
    s.rect(hx + 5, y + 3, 6, 7, HIDE[0]); s.rect(hx + 5, y + 3, 5, 1, HIDE[1]); s.rect(hx + 2, y + 9, 9, 1, HIDE[2]); s.set(hx + 9, y + 5, HIDE[2]); s.set(hx + 9, y + 6, OUTLINE);
    s.rect(hx + 5, y + 8, 5, 1, HIDE[2]);
    // big horn, small horn, ear
    for (let k = 0; k < 9; k++) { const w = 4 - Math.floor(k / 2.6); s.rect(hx + 8 + k * 0.45, y + 2 - k, w, 1, HORN[0]); s.set(hx + 7 + k * 0.45 + w, y + 2 - k, HORN[1]); }
    s.rect(hx + 5, y, 2, 3, HORN[0]); s.set(hx + 5, y - 1, HORN[0]);
    s.rect(hx - 5, y - 5, 3, 5, HIDE[0]); s.rect(hx - 4, y - 4, 1, 3, 0xd89ab0); s.set(hx - 4, y - 6, HIDE[1]);
    if (!bald) { s.rect(hx - 2, y - 3, 5, 3, hair[0]); s.rect(hx - 1, y - 4, 3, 1, hair[1]); s.rect(hx - 1, y - 3, 2, 1, hair[1]); s.set(hx + 3, y - 1, hair[0]); }
    // cross
    s.rect(hx + 2, y + 4, 2, 2, 0xffffff); s.rect(hx + 3, y + 4, 1, 2, OUTLINE); s.line(hx + 1, y + 2, hx + 4, y + 3, OUTLINE);
    if (pose === 'shout' && i) s.rect(hx + 6, y + 8, 4, 2, 0x6c2436);
  }
  // scarf knot
  if (!look.dress && !look.smart) { s.rect(cx + lean - 5, top + 1, 11, 3, scarf[0]); s.rect(cx + lean - 5, top + 3, 10, 1, scarf[2]); }
  if (!armless) arm(hands[1], false);
  if (phone) {
    // held up on its end, the screen towards him. scene.ts changes what is on it
    const x = cx + phoneX, y = floor - phoneY;
    s.rect(x - 2, y - 4, 5, 8, CASE[0]); s.rect(x + 2, y - 4, 1, 8, CASE[1]); s.rect(x - 2, y - 3, 3, 6, 0xbfefff);
    s.rect(x - 1, y + 2, 3, 2, scarf[swings ? 2 : 0]);
  }
  s.outline(OUTLINE);
  return s;
}

export type PlayerArt = Record<Pose, { right: HTMLCanvasElement; left: HTMLCanvasElement }[]>;

function paintPlayer(look: Look, missing: Missing) {
  const out = {} as PlayerArt;
  for (const pose of Object.keys(FRAMES) as Pose[]) {
    out[pose] = Array.from({ length: FRAMES[pose] }, (_, i) => { const f = frame(look, pose, i, missing); return { right: f.toCanvas(), left: f.toCanvas(true) }; });
  }
  return out;
}

const painted = new Map<string, PlayerArt>();

/** A character's pictures, painted the first time they are needed. */
export function playerArt(name: SkinName, missing: Missing = { bald: false, hatless: false }) {
  const key = `${name} ${missing.bald} ${missing.hatless} ${!!missing.rhino} ${!!missing.hoops} ${!!missing.losses && !missing.rhino && !missing.hoops} ${!!missing.phone} ${!!missing.skates} ${!!missing.armless} ${missing.outfit}`;
  let art = painted.get(key);
  if (!art) painted.set(key, art = paintPlayer({ ...lookOf(name), ...(missing.outfit && OUTFITS[missing.outfit]) }, missing));
  return art;
}

/** A basketball to suit the star, in two turns. */
export function ballFrames() {
  return [0, 1].map((turn) => {
    const s = new Surface(15, 15);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y < 37) {
      const [a, b] = turn ? [Math.round((x + y) * 0.71), Math.round((y - x) * 0.71)] : [x, y];
      const seam = a === 0 || b === 0 || Math.abs(Math.hypot(Math.abs(a) - 8, b) - 5) < 0.5;
      s.set(7 + x, 7 + y, seam ? 0x8a3f22 : x + y < -4 ? 0xffa85a : x + y > 5 ? 0xb85c28 : 0xe87e34);
    }
    s.outline(OUTLINE);
    return s.toCanvas();
  });
}

/** The thrown cap, turning: side, front, other side. */
export function hatFrames() {
  const rows = HAIR.cap.rows.slice(0, 7), pal: Record<string, number> = { C: 0x2f62c0, c: 0x4f86dc, D: 0x24468c, G: 0x2c8a5c, W: 0xf1f6ff };
  const side = new Surface(19, 10), front = new Surface(19, 10);
  rows.forEach((row, j) => [...row].forEach((ch, k) => { if (pal[ch] !== undefined) side.set(k + 1, j + 1, pal[ch]); }));
  front.rect(6, 1, 7, 1, pal.c); front.rect(4, 2, 11, 2, pal.C); front.rect(4, 2, 3, 2, pal.c); front.rect(3, 4, 13, 2, pal.C); front.rect(13, 3, 3, 3, pal.D); front.rect(8, 2, 3, 2, pal.W);
  front.rect(2, 6, 15, 2, pal.G); front.rect(3, 8, 13, 1, 0x1d6448);
  side.outline(OUTLINE); front.outline(OUTLINE);
  const f = front.toCanvas();
  return [side.toCanvas(), f, side.toCanvas(true), f];
}

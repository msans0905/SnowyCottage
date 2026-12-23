import { lookOf, type CharacterName, type HairStyle, type Look } from '../../game/characters.ts';
import { CARD_H, CARD_W } from '../../screen/select.ts';
import { drawText } from '../tools/font.ts';
import { BLACK_CAP } from './player.ts';
import { OAK, OUTLINE, WOOD, icicles, planks, puff, snowCap, type Circle } from '../tools/materials.ts';
import { Surface, clamp, fbm, hash, mix, noise, pick } from '../tools/surface.ts';

const W = CARD_W - 6, H = CARD_H - 13;
const CX = W >> 1, CY = 19;           // middle of the face
const CAP = [0x2f62c0, 0x4f86dc, 0x24468c], BRIM = [0x2c8a5c, 0x1d6448];

/** Hair as puffs around the face: some behind it, some over the forehead. x is measured from the middle. */
const HAIR: Record<HairStyle, { back: Circle[]; front: Circle[] }> = {
  curly: {
    back: [[0, 12, 11], [-9, 14, 4], [9, 14, 4]],
    front: [[-8, 11, 3.5], [-5, 8, 4], [0, 7, 4.5], [5, 8, 4], [8, 11, 3.5], [-2, 5, 3.5], [4, 5, 3.5]],
  },
  long: {
    back: [[0, 12, 12], [-10, 15, 4], [10, 15, 4], [-10, 20, 2.8], [10, 20, 2.8]],
    front: [[-9, 12, 3.5], [-6, 8, 4.5], [0, 7, 4.5], [6, 8, 4.5], [9, 12, 3.5], [-3, 5, 4], [4, 5, 4], [3, 11, 2]],
  },
  swept: {
    back: [[0, 11, 10], [-8, 14, 3.5], [8, 14, 3.5]],
    front: [[-8, 11, 3], [-6, 7, 4], [-1, 5, 4.5], [5, 6, 4.5], [8, 10, 3.5]],
  },
  mop: {
    back: [[0, 12, 13], [-11, 15, 4.5], [11, 15, 4.5]],
    front: [[-10, 13, 4], [-8, 8, 5], [-2, 6, 6], [5, 7, 5.5], [9, 9, 4.5], [10, 14, 3.5], [-4, 11, 2.5]],
  },
  sack: { back: [], front: [] },
  flowing: { back: [], front: [] }, beanie: { back: [], front: [] }, straw: { back: [], front: [] },   // never on a card
  spiky: { back: [], front: [[-7, 11, 3], [-3, 9, 3.5], [2, 9, 3]] },
  cap: { back: [[-9, 17, 3.5], [9, 17, 3.5], [-9, 21, 2.5], [9, 21, 2.5]], front: [] },
  backcap: { back: [[-9, 15, 3], [9, 15, 3], [-9, 18, 2], [9, 18, 2]], front: [] },
  fringe: {
    back: [[0, 12, 11], [-9, 14, 4], [9, 14, 4]],
    front: [[-8, 11, 3.5], [-6, 7, 4], [0, 6, 5], [6, 7, 4], [8, 11, 3.5], [-4, 12, 2.5], [0, 12, 2.7], [4, 12, 2.5]],
  },
  messy: {
    back: [[0, 11, 11], [-10, 13, 4.5], [10, 14, 4.5]],
    front: [[-9, 11, 4], [-7, 6, 4], [-1, 5, 5], [6, 6, 4.5], [9, 11, 4], [-10, 6, 2], [9, 4, 2], [2, 11, 2.5], [-3, 11, 2.3]],
  },
};

/** Head and shoulders, painted at full size rather than scaled up from the sprite. */
function bust(look: Look, seed: number) {
  const s = new Surface(W, H), [skin, skinLit, skinDark] = look.skin, [hair, hairLit, hairDark] = look.hair;
  const hairPal = [hairLit, mix(hairLit, hair, 0.5), hair, hair, hairDark];
  const shift = (c: Circle[]) => c.map(([x, y, r]): Circle => [CX + x, y, r]);
  const { back, front } = HAIR[look.style];
  if (back.length) puff(s, shift(back), [hair, hair, hairDark, hairDark], seed, 0.45);

  // Shoulders
  const [coat, coatLit, coatDark] = look.coat;
  for (let y = 29; y < H; y++) {
    const half = Math.round(9 + Math.sqrt(y - 29) * 4.4);
    for (let x = -half; x <= half; x++) {
      let c = pick([coatLit, coat, coat, coatDark], 0.42 + (x / half) * 0.42 + (noise(x / 4 + 20, y / 3, seed) - 0.5) * 0.4);
      if (look.front === 'stripes' && (y + 1) % 5 < 2) c = x > 8 ? 0xcfc3c0 : 0xf6efe2;
      s.set(CX + x, y, c);
    }
  }
  if (look.front === 'tie') for (let y = 31; y < H; y++) {
    const v = Math.max(2, 9 - (y - 31));
    s.rect(CX - v, y, v * 2 + 1, 1, 0xf1f6ff); s.rect(CX - 1, y, 3, 1, look.scarf[0]); s.set(CX + 1, y, look.scarf[2]);
  }

  // Neck, ears, face
  s.rect(CX - 4, 26, 9, 5, skinDark);
  for (const d of [-1, 1]) { s.rect(CX + d * 9 - 1, CY - 1, 3, 5, d < 0 ? skin : skinDark); s.rect(CX + d * 9, CY, 1, 3, mix(skinDark, 0xd0605c, 0.3)); }
  const inFace = (x: number, y: number) => (x / 8.6) ** 2 + (y / (y > 0 ? 10.6 : 11)) ** 2 < 1;
  const skinAt = (x: number, y: number) => pick([skinLit, skin, skin, skinDark], 0.36 + x / 26 + y / 44 + (noise(x / 3 + 9, y / 3 + 9, seed) - 0.5) * 0.12);
  for (let y = -11; y <= 10; y++) for (let x = -9; x <= 9; x++) if (inFace(x, y)) s.set(CX + x, CY + y, skinAt(x, y));
  if (look.pointed) for (let x = 3; x <= 18; x++) {
    const t = (x - 3) / 15;
    for (let y = Math.round(-9 + t * 7); y <= 7 - t * 8; y++) s.set(CX + x, CY + y, y > 4 - t * 7 ? skinDark : t > 0.8 ? skin : skinAt(x * 0.4, y));
  }

  // Beard first, so the mouth sits on top of it
  if (look.beard) for (let y = 2; y <= 10; y++) for (let x = -8; x <= 8; x++) {
    if (!inFace(x, y)) continue;
    const jaw = y > 7 - Math.max(0, Math.abs(x) - 4) * 1.3, lip = y === 4 && Math.abs(x) < 5, chin = y > 7 && Math.abs(x) < 4;
    const base = s.at(CX + x, CY + y);
    if (look.beard === 'full' && (jaw || lip || (y > 4 && Math.abs(x) > 3))) s.set(CX + x, CY + y, hash(x, y, seed) > 0.82 ? hairLit : hair);
    if (look.beard === 'stubble' && (jaw || lip)) s.set(CX + x, CY + y, mix(base, hair, hash(x, y, seed) > 0.5 ? 0.45 : 0.28));
    if (look.beard === 'goatee' && (chin || (lip && look.grin))) s.set(CX + x, CY + y, mix(base, look.style === 'spiky' ? 0x7a4636 : hair, hash(x, y, seed) > 0.3 ? 0.8 : 0.5));
  }

  // Features
  const brow = look.style === 'spiky' ? 0x5a3a35 : hairDark;
  for (const d of [-1, 1]) {
    const ex = CX + d * 4;
    s.rect(ex - 2, CY - 4, 4 + (d < 0 ? 1 : 0), 1, brow); s.set(ex + (d < 0 ? 2 : -2), CY - 3, brow);
    s.rect(ex - 1, CY - 1, 3, 2, 0xffffff); s.rect(ex, CY - 1, 2, 2, look.style === 'cap' ? 0x3a6ea8 : OUTLINE); s.rect(ex - 1, CY - 2, 3, 1, OUTLINE);
    s.set(CX + d * 6, CY + 3, mix(skin, 0xe86a5c, 0.35)); s.set(CX + d * 5, CY + 3, mix(skin, 0xe86a5c, 0.25));
    if (look.glasses !== undefined) {
      const g = look.glasses;
      s.rect(ex - 3, CY - 3, 7, 1, g); s.rect(ex - 3, CY + 2, 7, 1, g); s.rect(ex - 3, CY - 2, 1, 4, g); s.rect(ex + 3, CY - 2, 1, 4, g);
      s.set(ex - 2, CY - 2, 0xd8e4fa); s.set(ex + 2, CY + 1, 0xd8e4fa);
      s.rect(d < 0 ? CX - 9 : CX + 8, CY - 2, 2, 1, g);
    }
  }
  s.rect(CX + 1, CY, 1, 3, skinDark); s.rect(CX - 1, CY + 3, 3, 1, skinDark); s.set(CX - 1, CY + 1, skinLit);
  if (look.grin) {
    const g = look.style === 'mop' ? 5 : 4;
    s.rect(CX - g, CY + 5, g * 2 + 1, 1, 0x8c3f4a); s.rect(CX - g + 1, CY + 6, g * 2 - 1, 1, 0xffffff);
    if (g > 4) s.rect(CX - g + 1, CY + 5, g * 2 - 1, 1, 0xffffff);
    s.rect(CX - g + 2, CY + 7, g * 2 - 3, 1, 0xb85a5c);
  } else { s.rect(CX - 3, CY + 6, 6, 1, 0x9c4a50); s.set(CX + 3, CY + 5, 0x9c4a50); }

  // Hair over the forehead, or a cap
  if (look.style === 'cap') {
    for (let y = 3; y < 11; y++) { const v = Math.round((1 - ((11 - y) / 9) ** 4) ** 0.5 * 10); s.rect(CX - v, y, v * 2 + 1, 1, (x) => CAP[x < CX - v * 0.3 ? 1 : x > CX + v * 0.55 ? 2 : 0]); }
    s.rect(CX - 2, 4, 5, 3, 0xf1f6ff); s.rect(CX, 5, 1, 1, 0xd0413c); s.rect(CX - 1, 2, 3, 1, CAP[1]);
    for (let y = 8; y < 14; y++) { const v = Math.round(12 - Math.abs(y - 10.5) * 0.7); s.rect(CX - v, y, v * 2 + 1, 1, y < 9 ? CAP[1] : (x) => BRIM[(y > 12 || x > CX + 6) ? 1 : 0]); }
  } else if (look.style === 'backcap') {
    // on backwards: a round crown, a gap with hair showing through, and the strap across the forehead
    for (let y = 1; y < 12; y++) { const v = Math.round((1 - ((12 - y) / 11.5) ** 3) ** 0.5 * 11); s.rect(CX - v, y, v * 2 + 1, 1, (x) => BLACK_CAP[x < CX - v * 0.35 ? 1 : x > CX + v * 0.55 ? 2 : 0]); }
    for (let y = 6; y < 10; y++) { const v = [4, 6, 6, 7][y - 6]; s.rect(CX - v, y, v * 2 + 1, 1, (x) => (y === 6 || Math.abs(x - CX) === v ? OUTLINE : hash(x, y, seed) > 0.55 ? hairLit : hair)); }
    s.rect(CX - 10, 10, 21, 2, BLACK_CAP[0]); s.rect(CX - 10, 10, 21, 1, BLACK_CAP[1]); s.rect(CX - 9, 12, 19, 1, skinDark);
    for (let x = -4; x <= 4; x += 2) s.set(CX + x, 11, BLACK_CAP[2]);
    s.rect(CX - 2, 4, 5, 1, 0xf1f6ff);
  } else puff(s, shift(front), hairPal, seed + 3, 0.5);
  if (look.style === 'spiky') {
    for (const [x, y] of [[-20, 13], [-19, 6], [-14, 1], [-7, 0], [0, 2]]) {
      for (let i = 0; i <= 14; i++) { const t = i / 14, r = Math.round(1 + t * 4); s.rect(CX + x + (-6 - x) * t - r / 2, y + (10 - y) * t, r, 1, hair); s.set(CX + x + (-6 - x) * t - r / 2, y + (10 - y) * t, hairLit); }
      s.line(CX + x + 2, y + 2, CX - 5, 11, hairDark);
    }
  }

  // Scarf, then whatever is on the coat
  for (let y = 29; y < 33; y++) s.rect(CX - 8 + (y === 29 ? 1 : 0), y, 17 - (y === 29 ? 2 : 0), 1, (x) => y === 32 ? look.scarf[2] : x < CX - 3 && y < 31 ? look.scarf[1] : (x + y) % 6 === 0 ? look.scarf[2] : look.scarf[0]);
  if (look.front === 'emblem') { s.rect(CX + 9, 33, 2, 3, 0xffffff); s.rect(CX + 8, 34, 4, 1, 0xffffff); s.set(CX + 11, 32, 0xffffff); }
  if (look.front === 'tee') for (let y = 33; y < H; y++) { s.rect(CX - 5, y, 11, 1, 0x232a58); s.set(CX - 6, y, coatLit); s.set(CX + 6, y, coatDark); }
  if (look.front === 'buttons') { s.rect(CX, 33, 1, H - 33, coatDark); s.set(CX + 1, 34, OUTLINE); }
  if (look.front === 'scribble') { s.line(CX - 9, 34, CX - 5, 35, OUTLINE); s.line(CX - 2, 35, CX + 1, 34, OUTLINE); s.line(CX + 4, 34, CX + 8, 35, OUTLINE); }
  if (look.front === 'splash') for (let i = 0; i < 16; i++) s.set(CX + 3 + hash(i, 1, 5) * 13, 33 + hash(i, 2, 5) * 4, look.scarf[i % 2]);
  s.outline(OUTLINE);
  return s;
}

/** A cottage window with someone in it. Lit for the racer being chosen. */
function card(name: CharacterName, seed: number, lit: boolean) {
  const s = new Surface(CARD_W + 6, CARD_H + 10), x0 = 3, y0 = 6, face = bust(lookOf(name), seed);
  s.rect(x0, y0, CARD_W, CARD_H, lit ? planks([0xb86a2c, 0xe09a3c, 0xf5bd3f, 0xffd978, 0xffeeb0], seed, 4) : planks(WOOD, seed, 4));
  s.rect(x0, y0, CARD_W, 1, lit ? 0xffeeb0 : OAK[3]); s.rect(x0, y0, 1, CARD_H, lit ? 0xffeeb0 : OAK[3]);
  const pal = lit ? [0xf0a048, 0xffb95c, 0xffcf6b, 0xffe59a] : [0x40548e, 0x5068a4, 0x647eba, 0x7d98ce];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, wall = pick(pal, clamp(0.85 - y / H * 0.7 + (fbm(x / 7, y / 6, seed) - 0.5) * 0.7));
    s.set(x0 + 3 + x, y0 + 3 + y, face.data[i + 3] ? face.at(x, y) : wall);
  }
  s.rect(x0 + 2, y0 + 2, W + 2, 1, OUTLINE); s.rect(x0 + 2, y0 + 3, 1, H, OUTLINE);
  s.rect(x0, y0 + H + 3, CARD_W, CARD_H - H - 3, planks(lit ? OAK : WOOD, seed + 1, 5, false));
  s.rect(x0, y0 + H + 3, CARD_W, 1, lit ? 0xffeeb0 : OAK[2]);
  s.outline(OUTLINE);
  icicles(s, x0 + 1, x0 + CARD_W - 1, () => y0 + 2, 3, seed + 2);
  snowCap(s, x0 - 2, x0 + CARD_W + 2, y0 + 1, 5, seed + 4);
  const c = s.toCanvas();
  drawText(c.getContext('2d')!, name, x0 + CARD_W / 2, y0 + H + 5, 1, lit ? '#ffffff' : '#d8e4fa');
  return c;
}

/** Where the card's corner sits inside its image; the snow hangs over the edge. */
export const CARD_OX = 3, CARD_OY = 6;

export const paintCards = (names: readonly CharacterName[]) =>
  names.map((n, i) => ({ idle: card(n, i * 7 + 3, false), lit: card(n, i * 7 + 3, true) }));

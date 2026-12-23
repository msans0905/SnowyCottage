import { Surface, mix } from '../tools/surface.ts';
import { OAK, OUTLINE, WOOD, icicles, inClimate, planks, snowCap } from '../tools/materials.ts';
import { drawText } from '../tools/font.ts';

// RIVALS: the stand by the start that turns the training dummies into opponents. Temporary.

export const STAND_ART = { w: 72, h: 78, base: 72 };

/** A little race desk: a board, two chequered flags, and the bots' colours along the front. Snow only settles on it in the village. */
export function botStand(warm: boolean): HTMLCanvasElement {
  return inClimate(warm, () => {
    const s = new Surface(STAND_ART.w, STAND_ART.h), { base } = STAND_ART, cx = 36;
    for (const x of [cx - 23, cx + 20]) s.rect(x, 22, 3, base - 22, planks(OAK, x, 3));
    s.rect(cx - 26, 14, 52, 15, planks(WOOD, 47, 5, false)); s.rect(cx - 26, 14, 52, 1, OAK[4]); s.rect(cx - 26, 28, 52, 1, WOOD[0]);
    // flags, leaning out from the posts
    for (const d of [-1, 1]) {
      const px = cx + d * 26;
      for (let y = 0; y < 26; y++) s.set(px + Math.round(d * (26 - y) * 0.16), 24 + y, OAK[y & 1 ? 1 : 3]);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) s.set(px + d * (4 + i), 22 + j + (i > 3 && i < 7 ? 1 : 0), ((i / 3 | 0) + (j / 3 | 0)) & 1 ? 0xf6f0ff : 0x43365c);
    }
    s.rect(cx - 24, base - 22, 48, 4, OAK[4]); s.rect(cx - 24, base - 18, 48, 1, OAK[0]);
    s.rect(cx - 22, base - 17, 44, 17, (x, y) => { const c = Math.floor((x - cx + 22) / 11) & 1 ? 0x3b64a8 : 0xc7463c; return mix(c, OUTLINE, (x - cx + 22) % 11 === 10 ? 0.35 : y > base - 4 ? 0.22 : y < base - 14 ? 0.18 : 0); });
    s.rect(cx - 22, base - 2, 44, 2, OAK[1]);
    // a brass bell to ring them in, and the list of who is racing
    s.rect(cx - 13, base - 27, 7, 4, (x) => (x < cx - 10 ? 0xffe9a0 : 0xd8a838)); s.rect(cx - 11, base - 29, 3, 2, 0xf5bd3f); s.rect(cx - 14, base - 23, 9, 1, 0xa8702c);
    s.rect(cx + 3, base - 25, 13, 3, 0xf6f0ff); s.rect(cx + 5, base - 24, 8, 1, 0x9a94c0);
    snowCap(s, cx - 27, cx + 27, 14, 5, 71); icicles(s, cx - 24, cx + 24, () => 29, 3, 71); snowCap(s, cx - 26, cx - 10, base + 2, 4, 72); snowCap(s, cx + 10, cx + 27, base + 2, 4, 73);
    const img = s.toCanvas();
    drawText(img.getContext('2d')!, 'Bot race', cx + 0.5, 18, 1, '#ffe08f');
    return img;
  });
}

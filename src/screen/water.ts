import { PITS, WATER, groundAt, surfaceAt } from '../maps/level.ts';
import { cubaSea } from '../art/places/cuba/ground.ts';

// Water lies over everything in it, so it is drawn after the racers: see-through, darker further down, with a moving surface.

interface View { cx: number; cy: number; w: number; h: number; tick: number; ambient: number; lamps: number; light: HTMLCanvasElement }
/** A colour as this hour lights it. */
const lit = (c: number, by: number) => `rgb(${[16, 8, 0].map((s) => Math.round((((c >> s) & 255) * ((by >> s) & 255)) / 255)).join()})`;

export function paintWater(g: CanvasRenderingContext2D, { cx, cy, w, h, tick, ambient, lamps, light }: View) {
  const body = lit(0x3cc0d4, ambient), deep = lit(0x2060a8, ambient), shine = lit(0xffffff, ambient), pale = lit(0xb8f8f4, ambient);
  for (const o of [...WATER, ...PITS.filter((p) => p.wet !== undefined)]) {
    if (o.x > cx + w || o.x + o.w < cx) continue;
    const top = surfaceAt(o.x + 1), pit = 'wet' in o, end = cy + h, open = pit || cubaSea(o.x);
    if (lamps > 0.5 && !pit && !open) {
      // lamps under the water
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = (lamps - 0.5) * 0.9;
      for (let x = o.x + 60; x < o.x + o.w; x += 120) g.drawImage(light, Math.round(x - 60 - cx), top + 14 - 60 - cy, 120, 120);
      g.globalCompositeOperation = 'source-over';
    }
    const from = Math.max(o.x, cx - (cx & 1)), to = Math.min(o.x + o.w, cx + w);
    for (let x = from; x < to; x += 2) {
      const floor = pit ? Infinity : groundAt(x);
      if (floor <= top) continue;
      const y = top + Math.round(Math.sin(x / 11 + tick / 24) * 0.7 + Math.sin(x / 27 - tick / 37) * 0.8), foot = pit ? end : open ? Math.min(end, Math.round(top + 6 + (x - o.x) * 1.5 + Math.sin(tick / 46) * 5)) : Math.min(end, floor + 16), wide = Math.min(2, to - x), sx = x - cx;
      const column = (at: number) => { if (foot > at) g.fillRect(sx, at - cy, wide, foot - at); };
      g.globalAlpha = 0.3; g.fillStyle = body; column(y);
      g.globalAlpha = 0.12; g.fillStyle = deep; column(top + 24); column(top + 48); if (open) column(top + 74);
      if (open && !pit && foot < end) { g.globalAlpha = 0.75; g.fillStyle = shine; g.fillRect(sx, foot - cy, wide, 2); }   // its edge, running down the beach
      const crest = Math.sin(x / 9 - tick / 19) + Math.sin(x / 31 + tick / 29);
      g.globalAlpha = 0.85; g.fillStyle = crest > 0.3 ? shine : pale; g.fillRect(sx, y - cy, wide, crest > 1.1 ? 2 : 1);
      if (crest < -1.2) { g.globalAlpha = 0.4; g.fillStyle = shine; g.fillRect(sx, y + 5 - cy, wide, 1); }
      // light dancing on the bottom
      if (!pit && Math.sin(x / 7 + tick / 31) * Math.sin(x / 13 - tick / 43) > 0.55) { g.globalAlpha = 0.3; g.fillStyle = shine; g.fillRect(sx, floor + 2 - cy, wide, 1); }
    }
    if (open && !pit) {
      // the last of a wave running up the sand and back
      const reach = Math.round(10 + Math.sin(tick / 46) * 8);
      g.globalAlpha = 0.7; g.fillStyle = shine;
      for (let k = 0; k < 4; k++) g.fillRect(o.x + 10 - reach + k * 3 - cx, top - 6 + k * 2 - cy, reach + 6 + ((k * 5 + (tick >> 4)) % 5), 1);
    }
  }
  g.globalAlpha = 1;
}

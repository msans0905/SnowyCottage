import { GROUND, LEVEL_WIDTH, PITS, PLATFORMS, depthAt, groundAt, perMap, pitAt } from '../maps/level.ts';
import { BODY, type Player } from './physics.ts';
import { icePatches, type Sky } from './weather.ts';

// Everything slippery: the sheets snow leaves on the road, and what freezes under Plax's skates. Pure, like physics.ts.

/** Ice Plax left: which of SURFACES it is on, and from where to where. It lasts for the rest of the race. */
export type Sheet = [on: number, from: number, to: number];

/** Everything there is to skate on: every platform, by its position in PLATFORMS, then every level stretch of road between steps and pits. */
export let SURFACES: { x: number; y: number; w: number }[] = [];
perMap(() => {
  const all: typeof SURFACES = [...PLATFORMS];
  const edges = [...new Set([...GROUND.map((g) => g.x), ...PITS.flatMap((h) => [h.x, h.x + h.w]), LEVEL_WIDTH])].sort((a, b) => a - b);
  edges.slice(1).forEach((to, i) => { const x = edges[i]; if (!pitAt(x)) all.push({ x, y: groundAt(x), w: to - x }); });
  return all;
}, (all) => { SURFACES = all; });

/** Freezes whatever is under anyone on skates, unless it is under water. Ice on a platform goes when the platform breaks, so it grows back clean. */
export function layIce(ice: Sheet[], fighters: Player[], broken: readonly number[]): Sheet[] {
  let all = ice.some(([on]) => broken[on]) ? ice.filter(([on]) => !broken[on]) : ice;
  for (const p of fighters) if (p.skates && p.grounded && !p.gone && !depthAt(p.x, p.y)) SURFACES.forEach((s, on) => {
    if (s.y !== p.y || broken[on]) return;
    let from = Math.max(s.x, Math.floor(p.x - BODY.half)), to = Math.min(s.x + s.w, Math.ceil(p.x + BODY.half));
    if (from >= to || all.some(([o, a, b]) => o === on && a <= from && b >= to)) return;
    // joined to any it touches, so the list stays short
    const near = all.filter(([o, a, b]) => o === on && a <= to && b >= from);
    for (const [, a, b] of near) { from = Math.min(from, a); to = Math.max(to, b); }
    all = [...all.filter((o) => !near.includes(o)), [on, from, to]];
  });
  return all;
}

export const onIce = ({ sky, seed, ice }: { sky: Sky; seed: number; ice: Sheet[] }, p: Player) => p.grounded && (
  (sky.weather === 'snow' && p.y === groundAt(p.x) && icePatches(seed).some((i) => p.x > i.x && p.x < i.x + i.w))
  || ice.some(([on, from, to]) => p.x > from && p.x < to && SURFACES[on].y === p.y));

import { together } from './buddy.ts';
import { SNOWBALL } from './goods.ts';
import { BODY, PUNCH, SMASH, fallOut, type Player, type Power } from './physics.ts';

import { BLEED, CONFUSED, DUNK, HAT, HOOPS, SCISSORS, ULTS, ULT_FRAMES } from './ultimates.ts';

// Hitboxes and what a hit does. Pure, like physics.ts.

export interface Box { x: number; y: number; w: number; h: number }
export type AttackKind = 'punch' | 'smash' | 'scissors' | 'huh' | 'hat' | 'rhino' | 'falcon' | 'group' | 'dunk' | 'pen' | 'snow' | 'bolt' | 'fire';

/** stun, slow and guard are frames; push and lift are speeds. */
export interface Effect { stun: number; slow: number; push: number; lift: number }
export const EFFECTS = {
  /** By power: plain, red, purple. */
  punch: [
    { stun: 16, slow: 60, push: 165, lift: 90 },
    { stun: 30, slow: 80, push: 265, lift: 130 },
    { stun: 50, slow: 110, push: 390, lift: 190 },
  ],
  smash: { stun: 30, slow: 100, push: 120, lift: 190 },
  scissors: { stun: 14, slow: 0, push: 70, lift: 70 },
  hat: { stun: HAT.stun, slow: 0, push: 50, lift: 70 },
  rhino: { stun: 60, slow: 0, push: 300, lift: 210 },
  bolt: { stun: 80, slow: 60, push: 45, lift: 130 },
  fire: { stun: 80, slow: 60, push: 90, lift: 150 },
} satisfies { punch: Effect[]; smash: Effect; scissors: Effect; hat: Effect; rhino: Effect; bolt: Effect; fire: Effect };
const effectOf = (kind: Exclude<AttackKind, 'huh' | 'falcon' | 'group' | 'dunk' | 'pen' | 'snow'>, power: Power): Effect => (kind === 'punch' ? EFFECTS.punch[power] : EFFECTS[kind]);
/** Immunity left over once a stun wears off. */
const GUARD = 24;
/** How long a racer smokes and glows after touching a fire. Only for show: the stun is in EFFECTS. */
export const BURNT = 190;

/** An attack that is dangerous this frame. Breakable parts of the map can test against its box too. */
export interface Strike { by: number; kind: AttackKind; power: Power; box: Box; landed?: boolean }
export interface Hit { by: number; to: number; kind: AttackKind; power: Power; x: number; y: number }

export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Where a fighter can be hit. */
export function hurtBox(p: Player): Box {
  const { half, height } = p.hoops ? HOOPS.body : BODY;
  return { x: p.x - half - 1, y: p.y - height, w: half * 2 + 2, h: height };
}

/** Where a fighter's attack lands this frame, if it does. */
export function strikeOf(p: Player, by: number): Strike | null {
  if (p.finished || p.gone) return null;
  const f = p.actionFrame;
  if (p.rhino) return { by, kind: 'rhino', power: 1, box: { x: p.x - 13, y: p.y - 26, w: 26, h: 24 } };
  if (p.action === 'punch' && f >= PUNCH.hit && f < PUNCH.over) {
    if (p.hoops) {
      const reach = 29 + p.power * 4;
      return { by, kind: 'punch', power: p.power, box: { x: p.facing > 0 ? p.x : p.x - reach, y: p.y - 33, w: reach, h: 27 } };
    }
    const reach = 22 + p.power * 3;
    return { by, kind: 'punch', power: p.power, box: { x: p.facing > 0 ? p.x : p.x - reach, y: p.y - 21, w: reach, h: 15 } };
  }
  if (p.action === 'ult' && ULTS[p.character]?.kind === 'scissors' && f >= ULT_FRAMES.scissors.hit && f < ULT_FRAMES.scissors.over) {
    const { reach } = SCISSORS;
    return { by, kind: 'scissors', power: 1, box: { x: p.facing > 0 ? p.x : p.x - reach, y: p.y - 26, w: reach, h: 22 } };
  }
  if (p.action === 'dunk' && f >= DUNK.rise) return { by, kind: 'dunk', power: 2, box: { x: p.x - 17, y: p.y - 28, w: 34, h: 32 } };
  if (p.action === 'slam' && f < DUNK.over) return { by, kind: 'dunk', power: 2, box: { x: p.x - 36, y: p.y - 25, w: 72, h: 27 }, landed: true };
  const wide = p.hoops ? 4 : 0;
  if (p.action === 'smash' && f >= SMASH.windup) return { by, kind: 'smash', power: 0, box: { x: p.x - 10 - wide, y: p.y - 12, w: 20 + wide * 2, h: 16 } };
  if (p.action === 'land' && f < SMASH.over) return { by, kind: 'smash', power: 0, box: { x: p.x - 36 - wide, y: p.y - 14, w: 72 + wide * 2, h: 16 }, landed: true };
  return null;
}

/** Everyone's hits are found before any is applied, so list order gives no advantage. */
export function resolve(fighters: Player[]): { strikes: Strike[]; hits: Hit[] } {
  const strikes = fighters.map(strikeOf).filter((s) => s !== null);
  const hits: Hit[] = [];
  for (const s of strikes) fighters.forEach((to, i) => {
    if (i === s.by || together(fighters, s.by, i) || to.finished || to.gone || to.guard || (s.kind !== 'rhino' && fighters[s.by].struck.includes(i)) || !overlaps(s.box, hurtBox(to))) return;
    if (s.kind !== 'rhino') fighters[s.by].struck.push(i);   // a rhino can turn and come again
    hits.push({ by: s.by, to: i, kind: s.kind, power: s.power, x: (fighters[s.by].x + to.x) / 2, y: to.y - 14 });
  });
  // A rhino tosses people back over its shoulder, so it gains ground on them
  const away = hits.map((h) => (h.kind === 'rhino' ? -fighters[h.by].facing : Math.sign(fighters[h.to].x - fighters[h.by].x) || fighters[h.by].facing));
  hits.forEach((h, i) => applyHit(fighters[h.to], h.kind, h.power, away[i]));
  return { strikes, hits };
}

/** away is the direction to be pushed, 1 or -1. */
export function applyHit(p: Player, kind: AttackKind, power: Power, away: number) {
  if (kind === 'huh') { p.confused = CONFUSED; return; }
  if (kind === 'dunk') { fallOut(p); return; }
  if (kind === 'falcon' || kind === 'group' || kind === 'pen') return;   // see specials.ts
  if (kind === 'snow') {
    if (p.action === 'ult') p.reel = 0;
    p.frozen = SNOWBALL.frozen; p.vx = p.vy = 0; p.puff = 0;
    p.action = 'none'; p.actionFrame = 0; p.dash = 0; p.buffer = 0; p.queued = 0;
    return;
  }
  p.frozen = 0;   // any other blow breaks the ice
  if (kind === 'scissors') { p.bald = true; p.still = 0; if (!p.bleed) p.bleed = BLEED.time; }
  if (kind === 'fire') p.burnt = BURNT;
  const e = effectOf(kind, power);
  p.stun = Math.max(p.stun, e.stun); if (e.slow) p.slow = Math.max(p.slow, e.stun + e.slow); p.guard = p.stun + GUARD;
  p.vx = away * e.push; p.vy = -e.lift; p.grounded = false;
  p.puff = 0;   // knocked out of their hands
  if (p.action === 'ult') p.reel = 0;   // knocked off the lever
  p.action = 'none'; p.actionFrame = 0; p.dash = 0; p.buffer = 0; p.queued = 0;
}

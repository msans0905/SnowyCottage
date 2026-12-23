import type { Player } from './physics.ts';
import { overlaps, type Box, type Strike } from './combat.ts';
import { PLATFORMS, groundAt, shopLook, type Platform } from '../maps/level.ts';

// Platforms that attacks can break. Pure, like physics.ts.

/** Both lists go by position in PLATFORMS and have no gaps, so they can be sent as they are. */
export interface PlatformState {
  /** Frames until each platform is back. 0 is standing, and -1 is not in this race at all. */
  broken: number[];
  /** Damage taken so far, out of TOUGHNESS. */
  damage: number[];
}
export const newPlatforms = (seed: number): PlatformState => ({ broken: PLATFORMS.map(({ part }) => (part && shopLook(seed, part.shop) !== part.look ? -1 : 0)), damage: PLATFORMS.map(() => 0) });

/** Three punches of any power, or one down smash. */
export const TOUGHNESS = 3;
const DAMAGE = { punch: 1, smash: TOUGHNESS, scissors: 0, huh: 0, hat: 0, rhino: 0, falcon: 0, group: 0, dunk: 1, pen: 0, snow: 0, bolt: 0, fire: 0 };
/** Broken pieces return, so the road is never cut for good. */
export const REGROW = 360;

export interface Break { platform: number; by: number }

export const breakable = (f: Platform) => f.kind === 'ledge' || f.kind === 'bridge' || f.kind === 'glass';

/** The parts of a platform that an attack can touch: the deck, and the pillar under an ice ledge. */
export function platformBoxes(f: Platform): Box[] {
  const deck = { x: f.x, y: f.y, w: f.w, h: f.kind === 'ledge' ? 14 : 8 };
  if (f.kind !== 'ledge') return [deck];
  return [deck, { x: f.x + f.w * 0.32, y: f.y, w: f.w * 0.36, h: groundAt(f.x + f.w / 2) - f.y }];
}

/** Does this attack touch this platform? A dive counts only once it lands; a charged punch also catches the deck underfoot. */
export function touches(s: Strike, f: Platform) {
  if (!DAMAGE[s.kind] || ((s.kind === 'smash' || s.kind === 'dunk') && !s.landed)) return false;
  const box = s.kind === 'punch' && s.power ? { ...s.box, h: s.box.h + 10 } : s.box;
  return platformBoxes(f).some((b) => overlaps(box, b));
}

/** Count down the broken ones, then damage whatever was struck. Each attack counts once per platform. */
export function stepPlatforms(state: PlatformState, strikes: Strike[], fighters: Player[]): Break[] {
  const { broken, damage } = state, breaks: Break[] = [];
  PLATFORMS.forEach((f, i) => {
    if (broken[i]) { if (broken[i] > 0) broken[i]--; return; }
    if (!breakable(f)) return;
    for (const s of strikes) {
      const { chipped } = fighters[s.by];
      if (chipped.includes(i) || !touches(s, f)) continue;
      chipped.push(i);
      damage[i] += DAMAGE[s.kind];
      if (damage[i] < TOUGHNESS) continue;
      broken[i] = REGROW; damage[i] = 0;
      breaks.push({ platform: i, by: s.by });
      break;
    }
  });
  return breaks;
}

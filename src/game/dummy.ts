import { NO_INPUT, createPlayer, type Input, type Player } from './physics.ts';
import { groundAt } from '../maps/level.ts';
import { newRival, race, type Rival } from './rivals.ts';   // RIVALS
import type { World } from './world.ts';

// The training dummies: they wander near the start and never fight back.

export interface Brain { seed: number; wait: number; dir: -1 | 0 | 1; hop: number; rival: Rival /* RIVALS */ }

/** The stretch of road they keep to. */
export const DUMMY_AREA = { from: 240, to: 530 };

export function createDummy(seed = 7, x = 330): { body: Player; brain: Brain } {
  return { body: { ...createPlayer('Dummy'), pace: 0.45, x, y: groundAt(x), facing: -1 }, brain: { seed, wait: 40, dir: 0, hop: 0, rival: newRival() } };
}

/** Repeatable random number in 0..1. The seed lives in the brain, so replays match. */
function roll(b: Brain) {
  b.seed = (Math.imul(b.seed, 1664525) + 1013904223) >>> 0;
  return b.seed / 4294967296;
}

export function think(b: Brain, p: Player, i: number, world: World): Input {
  const racing = race(b.rival, p, i, world, () => roll(b)); if (racing) return racing;   // RIVALS
  b.wait--; b.hop = Math.max(0, b.hop - 1);
  if (b.wait <= 0) {
    const r = roll(b);
    b.dir = r < 0.36 ? -1 : r < 0.72 ? 1 : 0;
    b.wait = 30 + Math.floor(roll(b) * 80);
    if (roll(b) < 0.25) b.hop = 14;
  }
  if (p.x < DUMMY_AREA.from) b.dir = 1;
  if (p.x > DUMMY_AREA.to) b.dir = -1;
  return { ...NO_INPUT, left: b.dir < 0, right: b.dir > 0, jump: b.hop > 0 };
}

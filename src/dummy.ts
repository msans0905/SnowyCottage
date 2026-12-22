import { NO_INPUT, createPlayer, type Input, type Player } from './physics.ts';
import { groundAt } from './level.ts';

// The training dummy: wanders near the start and never fights back.

export interface Brain { seed: number; wait: number; dir: -1 | 0 | 1; hop: number }

/** The stretch of road it keeps to. */
export const DUMMY_AREA = { from: 240, to: 530 };

export function createDummy(seed = 7): { body: Player; brain: Brain } {
  const x = 330;
  return { body: { ...createPlayer('Dummy'), pace: 0.45, x, y: groundAt(x), facing: -1 }, brain: { seed, wait: 40, dir: 0, hop: 0 } };
}

/** Repeatable random number in 0..1. The seed lives in the brain, so replays match. */
function roll(b: Brain) {
  b.seed = (Math.imul(b.seed, 1664525) + 1013904223) >>> 0;
  return b.seed / 4294967296;
}

export function think(b: Brain, p: Player): Input {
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

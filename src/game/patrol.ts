import { level } from './buddy.ts';
import { applyHit, hurtBox, overlaps, type Strike } from './combat.ts';
import { floorAt } from '../maps/level.ts';
import { BODY, NO_INPUT, createPlayer, step, type Player } from './physics.ts';
import { fireBox, type Fire } from './weather.ts';

// The border patrol agent, once a search is over. Only for show, so each screen runs its own,
// but he is a body like everyone else: he falls, lands, trips into pits and gets burnt or punched.

/** Where he stands to search someone: just ahead of them, or behind them when there is nothing to stand on there. */
export function beside(p: Player, broken: readonly number[]): { x: number; y: number; side: 1 | -1 } {
  const side = !level(p.x + 15, p.y, broken) && level(p.x - 15, p.y, broken) ? -1 : 1;
  return { x: p.x + side * 15, y: p.y, side };
}

export const newAgent = (x: number, y: number): Player => ({ ...createPlayer('Officer'), x, y, grounded: false });

/** One step of running off along the road. He hops up steps but never looks for pits. False once he has fallen into one. */
export function runOff(o: Player, broken: readonly number[], strikes: readonly Strike[] = [], fires: readonly Fire[] = []) {
  const wall = o.grounded && floorAt(o.x + BODY.half + 8) < o.y - 1;
  step(o, { ...NO_INPUT, right: true, jump: wall ? !o.held.jump : o.vy < 0 && o.held.jump }, broken);
  if (o.gone) return false;
  if (!o.guard) for (const s of strikes) if (overlaps(s.box, hurtBox(o))) { applyHit(o, s.kind, s.power, Math.sign(o.x - s.box.x - s.box.w / 2) || 1); break; }
  if (!o.guard) for (const f of fires) if (overlaps(fireBox(f), hurtBox(o))) { applyHit(o, 'fire', 0, 1); break; }   // out the far side, so he does not run into it for ever
  return !o.gone;
}

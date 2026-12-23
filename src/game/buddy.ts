import { PLATFORMS, floorAt, groundAt } from '../maps/level.ts';
import { NO_INPUT, begin, createPlayer, fallOut, type Input, type Player } from './physics.ts';
import { BUDDY } from './ultimates.ts';

// Sienna, who comes when Jonathan calls. She is a fighter like any other, except that she
// follows somebody (Player.follows), never finishes and is nobody's choice of racer.
// Everything she knows is kept on her own Player, so every device works out the same moves.

/** Not here at all, rather than on her way back. */
export const AWAY = 1e6;

/** She waits out of sight from the start of the race, so the list of fighters never changes length. */
export const createBuddy = (follows: number): Player => ({ ...createPlayer('Sienna'), follows, gone: AWAY });

/** Whether two fighters are on the same side, and so cannot hurt each other. */
export const together = (fighters: Player[], a: number, b: number) => fighters[a].follows === b || fighters[b].follows === a;

/** Something to land on at x, at this height or lower. */
const footing = (x: number, y: number, broken: readonly number[]) =>
  floorAt(x) < Infinity || PLATFORMS.some((f, i) => !broken[i] && x > f.x && x < f.x + f.w && f.y >= y - 2);
/** Something to stand on at exactly this height. */
export const level = (x: number, y: number, broken: readonly number[]) =>
  floorAt(x) === y || PLATFORMS.some((f, i) => !broken[i] && x > f.x && x < f.x + f.w && f.y === y);

/** Beside him, a little behind when there is room, or right where he is. */
function arrive(p: Player, m: Player, broken: readonly number[]) {
  const back = m.x - m.facing * BUDDY.behind, x = m.grounded && back > 10 && level(back, m.y, broken) ? back : m.x;
  Object.assign(p, { x, y: m.y, vx: 0, vy: m.grounded ? 0 : m.vy, grounded: m.grounded, facing: m.facing, gone: 0, dropping: false, guard: BUDDY.guard, stun: 0, foe: -1, rest: 0 });
}

/** The nearest rival in range. Whoever she is after stays her target, near or far, until someone else is nearer. */
function choose(p: Player, i: number, fighters: Player[]) {
  const can = (o: Player, j: number) => j !== i && j !== p.follows && o.follows < 0 && !o.finished && !o.gone && !o.dropping;
  if (p.foe >= 0 && !can(fighters[p.foe], p.foe)) p.foe = -1;
  let near = p.foe < 0 ? BUDDY.reach + 1 : Math.abs(fighters[p.foe].x - p.x);
  fighters.forEach((o, j) => {
    const far = Math.abs(o.x - p.x);
    if (can(o, j) && far <= BUDDY.reach && Math.abs(o.y - p.y) <= BUDDY.tall && far < near) { near = far; p.foe = j; }
  });
}

/** Her buttons for this step, or null while she is not in the race. */
export function lead(fighters: Player[], i: number, broken: readonly number[]): Input | null {
  const p = fighters[i], m = fighters[p.follows];
  if (!m.buddy) {
    if (p.gone !== AWAY) Object.assign(p, createBuddy(p.follows));   // nothing left over from wherever she was
    return null;
  }
  if (p.gone === AWAY) p.gone = 1;
  if (p.gone) {
    // Back in a moment, however she was lost. While he is out himself, she waits for him to land
    p.gone = Math.min(p.gone, BUDDY.back) - 1;
    if (!p.gone && (m.gone || m.dropping)) p.gone = 1;
    if (!p.gone) arrive(p, m, broken);
    return null;
  }
  // Too far from him to be on his screen: back to his side
  if (!m.gone && !m.dropping && (Math.abs(m.x - p.x) > BUDDY.leash || Math.abs(m.y - p.y) > BUDDY.leash)) {
    fallOut(p); p.gone = BUDDY.back; p.foe = -1;
    return null;
  }
  p.rest = Math.max(0, p.rest - 1);
  // Once he is home the race is over for her too: no more fighting, and nobody can touch her
  if (m.finished) { p.foe = -1; p.guard = 2; } else choose(p, i, fighters);

  const foe = p.foe < 0 ? null : fighters[p.foe], to = foe ?? m, behind = m.x - m.facing * BUDDY.behind;
  const goal = foe ? foe.x : footing(behind, m.y, broken) ? behind : m.x, dx = goal - p.x, far = Math.abs(dx);
  let way = far > (foe ? BUDDY.close : 8) + Math.abs(p.vx) * 0.12 ? Math.sign(dx) : 0;
  p.pace = !foe && far > 50 ? BUDDY.catchUp : BUDDY.pace;

  // Punches, when they are in front of her and can feel it. Tapped, so never a charged one
  const swing = foe !== null && far <= BUDDY.fist && Math.abs(foe.y - p.y) < 18 && p.action === 'none' && !p.rest && !p.stun && !p.puff && !foe.guard && !foe.frozen;
  if (swing && far > 4 && p.facing !== Math.sign(dx)) way = Math.sign(dx);
  const punch = swing && (far <= 4 || p.facing === Math.sign(dx));
  if (punch) { p.rest = BUDDY.rest; begin(p, 'none'); }

  // Jumps: over a gap, up a step, or to someone higher up
  const ahead = p.x + way * 16, climb = to.grounded && to.y < p.y - 22 && far < 70;
  let jump: boolean;
  if (p.grounded) jump = !p.held.jump && (climb || (way !== 0 && (!footing(ahead, p.y, broken) || floorAt(ahead) < p.y - 2)));
  else if (p.vy < 0) jump = p.held.jump;   // held for the full height
  else jump = !p.held.jump && p.airJumps > 0 && (climb || !footing(p.x + p.vx * 0.15, p.y, broken));

  // Down: off a ledge towards someone below, or onto their head
  const under = to.y > p.y + 20 && footing(p.x, p.y, broken);
  const down = !p.held.down && !jump && under && (p.grounded ? to.grounded && far < 60 && p.y < groundAt(p.x) - 4 : foe !== null && far < 18 && !foe.guard);

  // A dash to catch him up, where the road is whole
  const dash = !foe && far > 100 && p.grounded && !p.dashWait && [30, 60, 90, 120].every((d) => floorAt(p.x + way * d) === p.y);
  return { ...NO_INPUT, left: way < 0, right: way > 0, jump, down, punch, dash };
}

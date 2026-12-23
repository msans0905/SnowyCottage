import { BODY, NO_INPUT, step, type Input, type Player } from './physics.ts';
import { hurtBox, overlaps } from './combat.ts';
import { onIce } from './ice.ts';
import { PLATFORMS, floorAt, groundAt } from '../maps/level.ts';
import { fireBox } from './weather.ts';
import type { World } from './world.ts';

// RIVALS: temporary, for testing alone. Standing still at a stand by the start turns the two training dummies into
// opponents who race to the end. To remove it, delete this file and everything marked RIVALS.

/** Where the stand is, how near counts, how long to stand still, and the steps before they set off. */
export const STAND = { x: 100, reach: 20, hold: 60, count: 180, behind: 18 };
/** What they are called once they race, in the order they stand. */
export const BOTS = ['Bot 1', 'Bot 2'] as const;
/** Steps between punches, how near somebody has to be, and how often each of them bothers to dash when they could. */
const FIGHT = { rest: 80, reach: 24, first: 150 }, DASHES = [0.05, 0.015];

/** One way over whatever is ahead: when to jump and jump again, and how long to hold each and keep going right. */
interface Move { jump: number; hold: number; air: number; airHold: number; steer: number }
/** Kept in the dummy's brain, so it is only ever where the dummies are: never in a party. */
export interface Rival { stood: number; since: number; go: number; move: Move | null; at: number; rest: number; falls: number; far: number; stuck: number }
export const newRival = (): Rival => ({ stood: 0, since: 0, go: 0, move: null, at: 0, rest: FIGHT.first, falls: 0, far: 0, stuck: 0 });

const first = (w: World) => Object.values(w.brains)[0]?.rival;
/** Whether there is a stand, whether they are racing, how much of the second has been stood, and what is left of 3, 2, 1 (below 0: how long they have been off). */
export const rivalry = (w: World) => { const r = first(w); return r ? { on: r.since > 0, stood: r.stood, left: r.since ? STAND.count - r.since : 0, go: r.go } : null; };

const atStand = (w: World) => w.fighters.some((p, i) => !w.brains[i] && p.follows < 0 && p.grounded && !p.vx && !p.stun && p.action === 'none' && p.y === groundAt(p.x) && Math.abs(p.x - STAND.x) <= STAND.reach);

/** The buttons for a bot that has been turned, or null while it is still a training dummy. */
export function race(r: Rival, p: Player, i: number, w: World, luck: () => number): Input | null {
  const which = Object.keys(w.brains).map(Number).indexOf(i);
  if (!r.since) {
    r.stood = atStand(w) ? r.stood + 1 : 0;
    if (r.stood < STAND.hold) return null;
    r.since = 1; p.pace = 1.7; p.character = BOTS[which] ?? BOTS[0];
  } else r.since++;
  if (r.since <= STAND.count) {
    // back to the stand, one behind the other, facing the right way
    const to = STAND.x - STAND.behind * (which + 1) - p.x, away = Math.abs(to) > 3 + Math.abs(p.vx) * 0.13;
    return { ...NO_INPUT, left: away && to < 0, right: away ? to > 0 : !p.vx && p.facing < 0 };
  }
  if (r.since === STAND.count + 1) { p.pace = 1; r.go = p.frame; r.far = p.x; }
  return run(r, p, w, luck, DASHES[which] ?? 0);
}

const right: Input = { ...NO_INPUT, right: true };
const press = (m: Move, t: number): Input => ({ ...NO_INPUT, right: t < m.steer, jump: (t >= m.jump && t < m.jump + m.hold) || (t >= m.air && t < m.air + m.airHold) });
/** Nothing at this height just ahead. */
const gap = (p: Player, broken: readonly number[]) => { const on = p.x + 2; return floorAt(on) !== p.y && !PLATFORMS.some((f, i) => !broken[i] && f.y === p.y && on < f.x + f.w && on > f.x); };
const wall = (p: Player) => floorAt(p.x + BODY.half + 8) < p.y - 1;
const burns = (p: Player, w: World, ahead = 0) => w.storm.fires.some((f) => { const b = hurtBox(p); return overlaps(fireBox(f), { ...b, w: b.w + ahead }); });
const edge = (p: Player, w: World) => gap(p, w.platforms.broken) || wall(p) || burns(p, w, 14);

const NEVER = 999, FOR = 100;
const JUMPS: Move[] = [NEVER, 20, 28, 38].flatMap((air) => [24, 12, 4].flatMap((hold) => [NEVER, 34, 22].map((steer) => ({ jump: 0, hold, air, airHold: 20, steer }))));
const DROPS: Move[] = [{ jump: NEVER, hold: 0, air: NEVER, airHold: 0, steer: NEVER }, ...[0, 8, 16].flatMap((air) => [NEVER, 20, 8].map((steer) => ({ jump: NEVER, hold: 0, air, airHold: 20, steer })))];

/** Where a move ends: landed, and run on to the next edge or for a moment. null when it ends in a pit or a fire. */
function attempt(from: Player, m: Move, w: World): { p: Player; t: number; landed: number; open: boolean } | null {
  const p = { ...from, held: { ...from.held } };
  let landed = 0;
  for (let t = 0; t < FOR + 40; t++) {
    step(p, landed ? right : press(m, t), w.platforms.broken, onIce(w, p));
    if (p.gone || burns(p, w)) return null;
    if (p.finished) return { p, t, landed: landed || t, open: true };
    if (!landed && p.grounded && t > 2) landed = t + 1;
    if (landed && t - landed > 30) return { p, t, landed, open: true };
    if (landed && t >= landed && p.grounded && edge(p, w)) return { p, t, landed, open: false };
  }
  return null;
}

/** The best way on from here that does not leave them stranded. */
function plan(p: Player, w: World, luck: () => number, wild: number): Move | null {
  const late = p.held.jump ? 1 : 0;   // the button has to come up first
  const ways = (q: Player) => (q.grounded ? [DROPS[0], ...JUMPS] : q.airJumps ? DROPS : DROPS.slice(0, 1)).map((m) => (late ? { ...m, jump: m.jump + late, air: m.air + late } : m));
  const found = ways(p).flatMap((m) => {
    const end = attempt(p, m, w);
    return end && (end.p.x > p.x + 3 || !p.grounded) ? [{ m, end, score: end.p.x - end.t * 2.3 + luck() * (8 + wild * 30) }] : [];
  }).sort((a, b) => b.score - a.score);
  const on = found.find(({ end }) => end.open || ways(end.p).some((m) => { const q = attempt(end.p, m, w); return q && q.p.x > end.p.x + 3; }));
  return (on ?? found[0])?.m ?? null;
}

function run(r: Rival, p: Player, w: World, luck: () => number, dashes: number): Input {
  r.rest = Math.max(0, r.rest - 1);
  if (p.finished) return NO_INPUT;
  if (p.gone || p.dropping || p.stun || p.frozen) { if (p.gone === 1) r.falls++; r.move = null; return NO_INPUT; }
  // Making no headway makes them try something less sensible
  if (p.grounded && p.x > r.far + 4) { r.far = p.x; r.stuck = r.falls = 0; } else r.stuck++;
  const wild = Math.min(6, r.falls + Math.floor(r.stuck / 240));

  if (r.move && (r.at > 2 && p.grounded || r.at > FOR)) r.move = null;
  if (!r.move && (p.grounded ? edge(p, w) : !attempt(p, DROPS[0], w))) { r.move = plan(p, w, luck, wild); r.at = 0; }
  if (r.move) return press(r.move, r.at++);

  if (p.grounded && !r.rest && p.action === 'none' && w.fighters.some((o, j) => !w.brains[j] && !o.gone && !o.guard && !o.finished && !o.frozen && o.x > p.x && o.x - p.x < FIGHT.reach && Math.abs(o.y - p.y) < 18)) {
    r.rest = FIGHT.rest;
    return { ...right, punch: true };
  }
  const dash = p.grounded && !p.dashWait && p.action === 'none' && luck() < dashes && [20, 40, 60, 80, 100, 120].every((d) => floorAt(p.x + d) === p.y) && !burns(p, w, 110);
  return { ...right, dash };
}

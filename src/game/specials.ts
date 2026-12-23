import { chance } from './chance.ts';
import { overlaps, hurtBox, type Hit } from './combat.ts';
import { GOAL_X, floorAt } from '../maps/level.ts';
import { begin, fallOut, type Player } from './physics.ts';
import { BUY, FALCONS, PEN, PHONE, REEL, SHIELD, SLING, SPIN, SYMBOLS, ULTS, ULT_FRAMES, falconLimit, symbolFrom } from './ultimates.ts';

// Ultimates that reach other racers without being thrown: Mass's falcons,
// Jewca's group buy, Gio's pen, Kai's phone and JP's arms. Pure, like physics.ts.

/** One bird. It has no place in the world until it dives: every screen shows it in its own sky. */
export interface Falcon {
  id: number;                     // the same on every device
  by: number;
  slot: number; of: number;       // which one of how many
  to: number;                     // who it dives at. -1 before it has chosen, or when there is nobody
  age: number;
  x: number; y: number;           // where the target is, or was when caught
}

const NOBODY = -1;
/** Different draws need different numbers. */
const DRAW = { count: 1, self: 10, target: 20, buyer: 30, member: 40 };

/** Falcons, JP and the group buy are after players, so Sienna never takes somebody's place. */
const canBeCaught = (p: Player) => p.follows < 0 && !p.finished && !p.gone && !p.shield;

/** A bird picks as it dives, so nobody can know before. Two never pick the same racer. */
function choose(f: Falcon, flock: Falcon[], fighters: Player[], seed: number) {
  const taken = flock.filter((o) => o !== f && o.by === f.by && o.to !== NOBODY).map((o) => o.to);
  const free = fighters.flatMap((p, i) => (canBeCaught(p) && !taken.includes(i) ? [i] : []));
  const uses = fighters[f.by].ults;
  if (free.includes(f.by) && chance(seed, DRAW.self + f.slot, f.by, uses) < FALCONS.self) return f.by;
  const others = free.filter((i) => i !== f.by);
  return others.length ? others[Math.floor(chance(seed, DRAW.target + f.slot, f.by, uses) * others.length)] : NOBODY;
}

/** The space around a fighter that counts as passing them. */
function around(p: Player, reach: number) {
  const b = hurtBox(p);
  return { x: b.x - reach, y: b.y - reach, w: b.w + reach * 2, h: b.h + reach * 2 };
}

export function stepSpecials(flock: Falcon[], fighters: Player[], seed: number): { falcons: Falcon[]; hits: Hit[] } {
  const hits: Hit[] = [];
  const falcons = flock.filter((f) => {
    f.age++;
    if (f.age === FALCONS.dives) f.to = choose(f, flock, fighters, seed);
    if (f.to !== NOBODY && f.age <= FALCONS.strikes) {
      const p = fighters[f.to];
      if (!canBeCaught(p)) f.to = NOBODY;
      else {
        f.x = p.x; f.y = p.y;
        if (f.age === FALCONS.strikes && p.ghost && p.dash) f.to = NOBODY;   // straight through
        else if (f.age === FALCONS.strikes) { hits.push({ by: f.by, to: f.to, kind: 'falcon', power: 1, x: p.x, y: p.y - 14 }); fallOut(p); }
      }
    }
    return f.age < FALCONS.leaves;
  });

  fighters.forEach((p, by) => {
    const kind = p.action === 'ult' ? ULTS[p.character]?.kind : undefined;
    if (kind === 'falcons' && p.actionFrame === ULT_FRAMES.falcons.hit) {
      const of = 1 + Math.floor(chance(seed, DRAW.count, by, p.ults) * falconLimit(fighters.filter((f) => f.follows < 0).length));
      for (let slot = 0; slot < of; slot++) falcons.push({ id: by * 100000 + p.ults * 10 + slot, by, slot, of, to: NOBODY, age: 0, x: p.x, y: p.y });
    }
    // Settled as the lever is pulled, so every screen can stop its reel on it
    if (p.reel === REEL.time) p.rolled = symbolFrom(chance(seed, DRAW.buyer, by, p.ults));
    if (p.reel === REEL.time - REEL.stop) { p.buys = p.rolled; p.buyTime = BUY.time; p.bought = []; if (p.rolled === SYMBOLS) p.shield = SHIELD; }
    // Whoever Gio passes has to try the pen. Not again until their head has cleared
    if (p.pen && !p.gone) fighters.forEach((to, i) => {
      if (i === by || to.finished || to.gone || to.guard || to.frozen || to.haze || !overlaps(around(p, PEN.reach), hurtBox(to))) return;
      if (to.action === 'ult') to.reel = 0;
      begin(to, 'none');
      to.dash = 0; to.queued = 0; to.puff = PEN.puff; to.mellow = PEN.slow; to.haze = PEN.haze;
      hits.push({ by, to: i, kind: 'pen', power: 0, x: to.x, y: to.y - 20 });
    });
    if (!p.buys || p.gone) return;
    const near = around(p, BUY.reach);
    fighters.forEach((to, i) => {
      if (!p.buys || i === by || to.follows >= 0 || to.finished || to.gone || to.guard || to.frozen || to.spin || p.bought.includes(i) || !overlaps(near, hurtBox(to))) return;
      p.bought.push(i);
      if (--p.buys === 0) p.buyTime = 0;
      begin(to, 'none');
      to.dash = 0; to.spins++; to.spin = SPIN.time;
      to.owed = symbolFrom(chance(seed, DRAW.member, i, to.spins));
      hits.push({ by, to: i, kind: 'group', power: 0, x: to.x, y: to.y - 14 });
    });
  });
  for (const p of fighters) if (ULTS[p.character]?.kind === 'sling') slingshot(p, fighters);
  watchPhones(fighters);
  return { falcons, hits };
}

/** Whoever is near a phone being watched has to watch it too, and drifts towards the nearest one. Settled afresh every step. */
function watchPhones(fighters: Player[]) {
  for (const to of fighters) {
    let near = PHONE.reach + 1, gap = 0;
    if (!to.finished && !to.gone && !to.dropping && !to.guard && !to.frozen) for (const p of fighters) {
      const dx = p.x - to.x;
      if (p === to || !p.phone || p.gone || p.frozen || Math.abs(p.y - to.y) > PHONE.tall || Math.abs(dx) >= near) continue;
      near = Math.abs(dx); gap = dx;
    }
    const caught = near <= PHONE.reach;
    to.stare = caught ? Math.sign(gap) || to.facing : 0;
    to.drawn = caught && near > PHONE.gap ? to.stare * PHONE.pull : 0;
  }
}

const firm = (x: number) => floorAt(x - 22) !== Infinity && floorAt(x + 22) !== Infinity && floorAt(x) !== Infinity;
/** The nearest place to x with solid road under it, between low and high. */
function firmNear(x: number, low: number, high: number) {
  for (let d = 0; d <= high - low; d += 4) for (const at of [x + d, x - d]) if (at >= low && at <= high && firm(at)) return at;
  return null;
}

/** JP's arms: out to the next two ahead, then all three swing round until he is between them. */
function slingshot(p: Player, fighters: Player[]) {
  if (p.haul) return;
  const { hit, over } = ULT_FRAMES.sling, out = p.action === 'ult';
  if (!out) { if (p.grab.length) p.grab = []; return; }   // hit, and they snap back
  const free = (to: Player, reach: number) => to !== p && to.follows < 0 && !to.finished && !to.gone && !to.dropping && !to.guard && !to.frozen && !to.haul && to.x > p.x && to.x - p.x <= reach && Math.abs(to.y - p.y) <= SLING.tall;
  if (p.actionFrame === hit) {
    p.grab = fighters.flatMap((to, i) => (free(to, SLING.reach) ? [i] : [])).sort((a, b) => fighters[a].x - fighters[b].x || a - b).slice(0, 2);
    if (!p.grab.length) p.ultWait = SLING.miss;
  }
  if (p.actionFrame !== over) return;
  p.grab = p.grab.filter((i) => free(fighters[i], SLING.reach + SLING.stretch));
  if (!p.grab.length) return;
  const held = p.grab.map((i) => fighters[i]).sort((a, b) => a.x - b.x), near = held[0], far = held[held.length - 1], middle = (near.x + far.x) / 2;
  const back = Math.min(SLING.back, (middle - p.x) * SLING.share), two = held.length > 1;
  // with only one to grab, he ends up just ahead of them
  const wanted = two ? middle - back : near.x - back + SLING.apart / 2;
  const x = firmNear(wanted, p.x, Math.min(far.x, GOAL_X - 20)) ?? near.x;
  const move = (f: Player, to: number, y: number) => {
    if (f.action === 'ult') f.reel = 0;
    begin(f, 'none');
    Object.assign(f, { haul: SLING.haul, fromX: f.x, fromY: f.y, toX: to, toY: Math.min(y, floorAt(to - 6), floorAt(to + 6)), dash: 0, queued: 0, buffer: 0, coyote: 0, puff: 0 });
  };
  // nobody is ever put down over a pit: they come back less far instead
  const settle = (f: Player, to: number) => move(f, firmNear(to, to, f.x) ?? f.x, f.y);
  settle(near, Math.min(near.x - back, two ? x - SLING.apart : Infinity));
  if (two) settle(far, Math.min(far.x, Math.max(far.x - back, x + SLING.apart)));
  move(p, x, two ? (near.y + far.y) / 2 : near.y);
}

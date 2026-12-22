import { chance } from './chance.ts';
import { overlaps, hurtBox, type Hit } from './combat.ts';
import { begin, fallOut, type Player } from './physics.ts';
import { BUY, FALCONS, PEN, REEL, SHIELD, SPIN, SYMBOLS, ULTS, ULT_FRAMES, falconLimit, symbolFrom } from './ultimates.ts';

// Ultimates that reach other racers without being thrown: Mass's falcons,
// Jewca's group buy and Gio's pen. Pure, like physics.ts.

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

const canBeCaught = (p: Player) => !p.finished && !p.gone && !p.shield;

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
      const of = 1 + Math.floor(chance(seed, DRAW.count, by, p.ults) * falconLimit(fighters.length));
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
      if (!p.buys || i === by || to.finished || to.gone || to.guard || to.frozen || to.spin || p.bought.includes(i) || !overlaps(near, hurtBox(to))) return;
      p.bought.push(i);
      if (--p.buys === 0) p.buyTime = 0;
      begin(to, 'none');
      to.dash = 0; to.spins++; to.spin = SPIN.time;
      to.owed = symbolFrom(chance(seed, DRAW.member, i, to.spins));
      hits.push({ by, to: i, kind: 'group', power: 0, x: to.x, y: to.y - 14 });
    });
  });
  return { falcons, hits };
}

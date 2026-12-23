import { chance } from './chance.ts';
import { BANDITS, BOOST, GHOST, SERVE, SHUT, STINK } from './goods.ts';
import { SHOPS, ZONES, spotOf, zoneIndexAt } from '../maps/level.ts';
import { begin, type Player } from './physics.ts';
import { stinks } from './tally.ts';

// Buying from the shops, and the border patrol after a bad buy. Pure, like physics.ts.

const DRAW = 50, NOSE = 70;   // what this luck is for. specials.ts has the numbers below

/** The shop this racer is standing at, by position in SHOPS, or -1. */
export const shopAt = (p: Player, seed: number) => (p.grounded ? SHOPS.findIndex((_, i) => { const s = spotOf(seed, i); return p.y === s.y && p.x > s.x && p.x < s.x + s.w; }) : -1);

/** Whether a shop is a police station at the moment. It is always the last one its victim stopped at. */
export const raided = (fighters: Player[], shop: number) => fighters.some((p) => p.raid > 0 && p.served[p.served.length - 1] === shop);

/** Out through the air, back along the road, dazed. */
function throwOut(p: Player, shop: number) {
  begin(p, 'none');
  Object.assign(p, { denied: [...p.denied, shop], browse: 0, evict: 0, dash: 0, buffer: 0, queued: 0, facing: 1, grounded: false, vx: -STINK.push, vy: -STINK.lift, stun: STINK.stun, guard: Math.max(p.guard, STINK.stun) });
}

/** shut is counted down here, and set after each sale. lost shops have nobody left to serve in them. */
export function stepShops(fighters: Player[], shut: number[], seed: number, lost: readonly number[] = []) {
  const at = fighters.map((p) => {
    patrol(p);
    if (p.evict && --p.evict === 0) throwOut(p, p.served[p.served.length - 1]);
    const i = p.follows >= 0 || p.gone || p.finished || p.frozen || p.search || p.evict || p.vx || p.stun || p.action !== 'none' ? -1 : shopAt(p, seed);
    if (i < 0 || lost.includes(i) || p.served.includes(i) || p.denied.includes(i)) { p.browse = 0; return -1; }
    p.browse = Math.min(SERVE, p.browse + 1);   // keeps their place while it is shut
    return i;
  });
  const police = (who: number, i: number) => chance(seed, DRAW, who, i) < BANDITS.odds;
  const smelled = (who: number, i: number, odds: number) => stinks(fighters[who]) && chance(seed, NOSE, who, i) < odds;
  SHOPS.forEach(({ sells }, i) => {
    const waited = shut[i] > 0;
    if (waited && --shut[i]) return;
    // One sniff is enough, and the shop stays open for everyone else. With the police on their way, those do it instead
    fighters.forEach((p, who) => {
      if (at[who] !== i || p.browse < STINK.notice || police(who, i) || !smelled(who, i, STINK.odds)) return;
      throwOut(p, i); at[who] = -1;
    });
    // Everyone waiting when it opens is served together, however long they have been there
    const buyers = fighters.flatMap((p, who) => (at[who] === i && (waited || p.browse >= SERVE) ? [who] : []));
    if (!buyers.length) return;
    shut[i] = SHUT;
    // one draw for the sale, so people served together get the same
    const bad = police(buyers[0], i);
    for (const who of buyers) {
      const p = fighters[who];
      p.browse = 0; p.served = [...p.served, i];
      if (bad) {
        p.raid = BANDITS.raid; p.zone = zoneIndexAt(p.x);
        p.checks = Math.min(BANDITS.borders, ZONES.length - 1 - p.zone);   // no more than there are borders left
        if (smelled(who, i, STINK.police)) p.evict = STINK.hold;
      } else if (sells === 'jump') p.boost = BOOST.time; else if (sells === 'ghost') p.ghost = GHOST.time; else p.snow = true;
    }
  });
}

/** Stops a wanted racer once they stand in a zone further on than any before, so being knocked back over a border costs nothing extra. */
function patrol(p: Player) {
  if (!p.checks || !p.grounded || p.gone || p.finished || p.dropping || p.stun || p.frozen || p.rhino || p.spin) return;
  if (p.action === 'ult' || p.action === 'dunk' || p.action === 'slam' || zoneIndexAt(p.x) <= p.zone) return;
  p.zone = zoneIndexAt(p.x); p.checks--; p.search = BANDITS.search;
  begin(p, 'none');
  p.vx = p.vy = 0; p.dash = 0; p.buffer = 0; p.queued = 0; p.guard = Math.max(p.guard, 2); p.facing = 1;
}

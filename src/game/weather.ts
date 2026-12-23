import { chance } from './chance.ts';
import { applyHit, hurtBox, overlaps, type Box, type Hit } from './combat.ts';
import { dogsNow } from './dog.ts';
import { GOAL_X, MAPS, PITS, PLATFORMS, PROPS, SHOPS, START, groundAt, indoors, perMap, segmentAt, spotOf, type MapId, type PlatformKind, type PropKind } from '../maps/level.ts';
import type { Player } from './physics.ts';
import { raided } from './shops.ts';

// The hour and the weather of a race, and what the weather does to people. Pure, like physics.ts.

export type Time = 'day' | 'evening' | 'night';
export type Weather = 'clear' | 'snow' | 'rain' | 'storm';
export interface Sky { time: Time; weather: Weather }
export const TIMES: readonly Time[] = ['day', 'evening', 'night'];
export const WEATHERS: readonly Weather[] = ['clear', 'snow', 'rain', 'storm'];
export const FAIR: Sky = { time: 'day', weather: 'clear' };

/** What this luck is for. The other files have the numbers below. */
const DRAW = { time: 80, weather: 81, wait: 82, kind: 83, near: 84, which: 85, off: 86, ice: 87, gap: 88, dog: 89 };

/** A third each for the hour. Half of all races are clear, and the other half are shared evenly. It never snows in Cuba, so those days are clear too. */
export function skyOf(seed: number, map: MapId = 'cottage'): Sky {
  const w = chance(seed, DRAW.weather), weather = w < 0.5 ? 'clear' : WEATHERS[1 + Math.floor((w - 0.5) * 6)];
  return { time: TIMES[Math.floor(chance(seed, DRAW.time) * 3)], weather: weather === 'snow' && MAPS[map].tropical ? 'clear' : weather };
}

// ---- Snow: ice on the road ----

export interface Patch { x: number; w: number }
let iced: { seed: number; patches: Patch[] } | null = null;   // only remembered, so it need not be worked out every step

/** Where the road is slippery in a snowy race. Level ground only, and never on the run-up to a pit. */
export function icePatches(seed: number): Patch[] {
  if (iced?.seed === seed) return iced.patches;
  const patches: Patch[] = [];
  for (let x = START.x + 110, i = 0; x < GOAL_X - 160; i++) {
    const w = 64 + Math.floor(chance(seed, DRAW.ice, i) * 90);
    if (segmentAt(x) !== segmentAt(x + w) || PITS.some((h) => x < h.x + h.w + 24 && x + w > h.x - 80)) { x += 30; continue; }
    patches.push({ x, w });
    x += w + 90 + Math.floor(chance(seed, DRAW.gap, i) * 200);
  }
  iced = { seed, patches };
  return patches;
}

// ---- Thunderstorm ----

/** at: the racer, shop, thing in WOOD or dog it is meant for. It lands when age reaches LIGHTNING.warn. */
export interface Bolt { id: number; kind: 'far' | 'racer' | 'wood' | 'keeper' | 'dog'; at: number; x: number; y: number; age: number }
/** Burns whoever touches it. x is its middle, y the top of what it burns on, and deep how far down that goes too. */
export interface Fire { id: number; x: number; y: number; half: number; deep: number; left: number }
export interface Storm {
  wait: number; strikes: number; bolts: Bolt[]; fires: Fire[];
  /** Shops whose keeper was struck, by position in SHOPS. Shut for the rest of the race. */
  lost: number[];
  /** Where the dogs are that were struck. It happens to each only once. */
  singed: number[];
}
export const newStorm = (): Storm => ({ wait: LIGHTNING.first, strikes: 0, bolts: [], fires: [], lost: [], singed: [] });

/**
 * Frames, except odds, which are shares of all strikes; the rest land far away and do nothing.
 * dog is a separate event, so it takes nothing from the others: after each strike, some frames later, these odds of one more bolt just for Muttley.
 * near is how far from some racer it looks for wood, so people see it happen. reach is how close to its victim is too close.
 */
export const LIGHTNING = { first: 240, every: [210, 510], warn: 48, over: 90, odds: { keeper: 0.01, racer: 0.33, wood: 0.36 }, dog: { odds: 0.1, after: 100 }, near: 230, reach: 13 } as const;
/** A fire lasts time frames and is low enough to jump. */
export const FIRE = { time: 360, tall: 18, catches: 8 };

const BURNS: PropKind[] = ['barrel', 'fence', 'woodpile', 'sign', 'beaverton', 'pine', 'pineTall', 'bare', 'bigTree', 'stallRed', 'stallGreen', 'stallBlue', 'palm', 'palmLean', 'jungleTree', 'banana'];
const BURNING: PlatformKind[] = ['plank', 'crates', 'deck', 'trunk', 'boat'], SOLID: PlatformKind[] = ['crates', 'trunk', 'boat'];
/** Everything lightning can set alight: trees and wooden things by the road, and planks, crates and the like. Clear of the start, the finish and the pits. */
export let WOOD: { x: number; y: number; half: number; deep: number }[] = [];
perMap(() => [
  ...PROPS.filter(([k]) => BURNS.includes(k)).map(([, x]) => ({ x, y: groundAt(x), half: 14, deep: 0 })),
  ...PLATFORMS.filter((f) => BURNING.includes(f.kind) && !f.part).map((f) => ({ x: f.x + f.w / 2, y: f.y, half: Math.min(14, f.w / 2 - 3), deep: SOLID.includes(f.kind) ? groundAt(f.x + f.w / 2) - f.y : 0 })),
].filter(({ x }) => x > START.x + 150 && x < GOAL_X - 90 && !indoors(x) && !PITS.some((h) => x > h.x - 64 && x < h.x + h.w + 64)), (wood) => { WOOD = wood; });

export const fireBox = (f: Fire): Box => ({ x: f.x - f.half, y: f.y - FIRE.tall, w: f.half * 2, h: FIRE.tall + f.deep + 1 });

function aim(storm: Storm, fighters: Player[], seed: number): Bolt {
  const n = storm.strikes, luck = chance(seed, DRAW.kind, n), { odds, near } = LIGHTNING;
  const pick = <T>(list: T[], what: number): T | undefined => list[Math.floor(chance(seed, what, n) * list.length)];
  const by = pick(fighters.flatMap((p, i) => (p.finished || p.gone || p.follows >= 0 ? [] : [i])), DRAW.near), x = by === undefined ? START.x : fighters[by].x;
  const bolt = (kind: Bolt['kind'], at: number, x: number, y: number): Bolt => ({ id: n, kind, at, x, y, age: 0 });
  if (by !== undefined && luck < odds.keeper) {
    const shop = pick(SHOPS.flatMap((_, i) => (storm.lost.includes(i) || raided(fighters, i) ? [] : [i])), DRAW.which);
    if (shop !== undefined) { const s = spotOf(seed, shop); return bolt('keeper', shop, s.x + s.w / 2 - 14, s.y); }
  } else if (by !== undefined && luck < odds.keeper + odds.racer) { if (!indoors(x)) return bolt('racer', by, x, fighters[by].y); }   // safe under a roof
  else if (by !== undefined && luck < odds.keeper + odds.racer + odds.wood) {
    const thing = pick(WOOD.flatMap((o, i) => (Math.abs(o.x - x) < near && !storm.fires.some((f) => f.x === o.x && f.y === o.y) ? [i] : [])), DRAW.which);
    if (thing !== undefined) return bolt('wood', thing, WOOD[thing].x, WOOD[thing].y);
  }
  return bolt('far', -1, x + (chance(seed, DRAW.off, n) - 0.5) * 300, 0);
}

/** A bolt for one of the dogs not struck yet, if luck has it. */
function aimAtDog(sky: Sky, storm: Storm, seed: number): Bolt[] {
  const luck = chance(seed, DRAW.dog, storm.strikes) / LIGHTNING.dog.odds, dogs = dogsNow({ sky, seed, storm }).filter((d) => !d.sad);
  if (luck >= 1 || !dogs.length) return [];
  const at = Math.floor(luck * dogs.length), { x } = dogs[at];
  return [{ id: -storm.strikes, kind: 'dog', at, x, y: groundAt(x), age: 0 }];   // below zero, so it never shares a number with a strike
}

export function stepWeather(sky: Sky, storm: Storm, fighters: Player[], seed: number): Hit[] {
  const hits: Hit[] = [];
  if (sky.weather === 'storm' && --storm.wait <= 0) {
    storm.strikes++;
    storm.bolts = [...storm.bolts, aim(storm, fighters, seed)];
    storm.wait = LIGHTNING.every[0] + Math.floor(chance(seed, DRAW.wait, storm.strikes) * (LIGHTNING.every[1] - LIGHTNING.every[0]));
  } else if (sky.weather === 'storm' && storm.strikes && storm.wait === LIGHTNING.dog.after) storm.bolts = [...storm.bolts, ...aimAtDog(sky, storm, seed)];
  storm.bolts = storm.bolts.filter((b) => {
    b.age++;
    const p = b.kind === 'racer' ? fighters[b.at] : null;
    if (p && b.age <= LIGHTNING.warn && !p.gone && !p.finished && !indoors(p.x)) { b.x = p.x; b.y = p.y; }   // it follows them until it lands
    if (b.age === LIGHTNING.warn) {
      if (b.kind === 'keeper') storm.lost = [...storm.lost, b.at];
      if (b.kind === 'dog') storm.singed = [...storm.singed, b.x];
      if (b.kind === 'wood') storm.fires = [...storm.fires, { id: b.id, x: b.x, y: b.y, half: WOOD[b.at].half, deep: WOOD[b.at].deep, left: FIRE.time }];
      if (b.kind === 'racer') fighters.forEach((to, i) => {
        if (to.finished || to.gone || to.guard || indoors(to.x) || Math.abs(to.x - b.x) > LIGHTNING.reach || Math.abs(to.y - b.y) > 24) return;
        applyHit(to, 'bolt', 0, -to.facing);
        hits.push({ by: i, to: i, kind: 'bolt', power: 2, x: to.x, y: to.y - 14 });
      });
    }
    return b.age < LIGHTNING.over;
  });
  storm.fires = storm.fires.filter((f) => --f.left > 0);
  for (const f of storm.fires) if (FIRE.time - f.left > FIRE.catches) for (const p of fighters) {
    if (p.finished || p.gone || p.guard || p.frozen || !overlaps(fireBox(f), hurtBox(p))) continue;
    applyHit(p, 'fire', 0, p.x < f.x ? -1 : 1);   // thrown back out the side they came from
    hits.push({ by: fighters.indexOf(p), to: fighters.indexOf(p), kind: 'fire', power: 1, x: p.x, y: p.y - 14 });
  }
  return hits;
}

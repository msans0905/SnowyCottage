import { chance } from './chance.ts';
import { GOAL_X, PITS, PLATFORMS, PROPS, SHOPS, START, depthAt, groundAt, indoors, perMap, segmentAt } from '../maps/level.ts';
import type { Sky, Storm } from './weather.ts';

// Muttley, the pirate dog who comes out in the rain. Only to look at: nothing in the race touches him but lightning.

export type DogPose = 'sit' | 'lie' | 'sleep';
/** sad: lightning has struck him. */
export interface Dog { x: number; pose: DogPose; sad?: boolean }
const POSES: readonly DogPose[] = ['sit', 'lie', 'sleep'];

/** What this luck is for. weather.ts has the numbers below. */
const DRAW = { count: 90, where: 91, pose: 92, spot: 93 };
/** The least room between two of him. */
export const APART = 700;
/** Everywhere he fits: level road, clear of pits, counters, small scenery and anything low enough to hide him. In front of a tree or an icefall is fine. */
const TALL = /pine|bare|icefall|lanternTree|lanternGate|beacon|palm|jungleTree|banana/;
export let DOG_SPOTS: number[] = [];
perMap(() => {
  const spots: number[] = [];
  for (let x = START.x + 250; x < GOAL_X - 200; x += 6) {
    const y = groundAt(x);
    if (!indoors(x) && !depthAt(x, y) && segmentAt(x - 26) === segmentAt(x + 26) && !PITS.some((h) => x > h.x - 42 && x < h.x + h.w + 42)
      && !SHOPS.some((s) => s.spots.some((o) => x > o.x - 45 && x < o.x + o.w + 45)) && !PROPS.some(([kind, at]) => Math.abs(at - x) < (TALL.test(kind) ? 12 : 32))
      && !PLATFORMS.some((f) => x > f.x - 20 && x < f.x + f.w + 20 && f.y > y - 46)) spots.push(x);
  }
  return spots;
}, (spots) => { DOG_SPOTS = spots; });

/** The only weather he comes out in. A thunderstorm counts. */
export const dogWeather = ({ weather }: Sky) => weather === 'rain' || weather === 'storm';

/** 1, 2 or 3 of him, evenly likely, when rain is falling. Otherwise none. */
export function dogsOf(sky: Sky, seed: number): Dog[] {
  if (!dogWeather(sky)) return [];
  const dogs: Dog[] = [], count = 1 + Math.floor(chance(seed, DRAW.count) * 3);
  for (let i = 0; i < count; i++) {
    const free = DOG_SPOTS.filter((x) => dogs.every((d) => Math.abs(d.x - x) >= APART));
    // somewhere near a point anywhere along the road, so stretches with few places get their share
    const near = START.x + chance(seed, DRAW.where, i) * (GOAL_X - START.x);
    const by = free.filter((x) => Math.abs(x - near) < 450), places = by.length ? by : free;
    dogs.push({ x: places[Math.floor(chance(seed, DRAW.spot, i) * places.length)], pose: POSES[Math.floor(chance(seed, DRAW.pose, i) * 3)] });
  }
  return dogs;
}

/** The same, as they are by now. Whoever lightning has struck is wide awake, singed and sad for the rest of the race. */
export const dogsNow = ({ sky, seed, storm }: { sky: Sky; seed: number; storm: Storm }): Dog[] =>
  dogsOf(sky, seed).map((d) => (storm.singed.includes(d.x) ? { x: d.x, pose: d.pose === 'sleep' ? 'lie' : d.pose, sad: true } : d));

/** How close a racer comes before he barks hello. Asleep, he does not. */
export const HELLO = 46;

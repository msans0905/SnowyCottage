import type { CharacterName } from './characters.ts';
import type { Tally } from './tally.ts';
import { FAIR, newStorm, stepWeather, type Sky, type Storm } from './weather.ts';
import { layIce, onIce, type Sheet } from './ice.ts';
import type { SkinName } from './characters.ts';
import { resolve, type Hit, type Strike } from './combat.ts';
import { createBuddy, lead } from './buddy.ts';
import { createDummy, think, type Brain } from './dummy.ts';
import { START, SHOPS, useMap, type MapId } from '../maps/level.ts';
import { newPlatforms, stepPlatforms, type Break, type PlatformState } from './platforms.ts';
import { stepProjectiles, type Projectile } from './projectiles.ts';
import { stepShops } from './shops.ts';
import { stepSpecials, type Falcon } from './specials.ts';
import { NO_INPUT, createPlayer, step, type Input, type Player } from './physics.ts';

// Everything in one race. Plain data that survives JSON, so it can be copied,
// compared or sent, and any device given the same inputs gets the same race.

export interface World {
  map: MapId;
  /** Racers first, in the order their inputs are given, then Sienna if Jonathan is racing, then anything with a brain. */
  fighters: Player[];
  /** Computer control, by position in fighters. */
  brains: Record<number, Brain>;
  platforms: PlatformState;
  projectiles: Projectile[];
  falcons: Falcon[];
  /** Frames until each shop opens again, by position in SHOPS. 0 is open. */
  shut: number[];
  /** Decides all the luck in this race. */
  seed: number;
  sky: Sky;
  /** Lightning, and what it has done. Empty in any other weather. */
  storm: Storm;
  /** What Plax has frozen. */
  ice: Sheet[];
  /** What happened on the latest step. */
  strikes: Strike[];
  hits: Hit[];
  breaks: Break[];
}

const LINE_UP = 16;

/** dummy: with the two training dummies. Fair weather unless told otherwise; real races pass skyOf(seed). */
export function createWorld(racers: SkinName[], dummy = true, seed = 1, { streaks = {}, losses = {} }: Partial<Tally> = {}, sky = FAIR, map: MapId = 'cottage'): World {
  useMap(map);
  // Lined up behind the start, so nobody begins inside anybody else
  const apart = Math.min(LINE_UP, Math.floor((START.x - 12) / Math.max(1, racers.length - 1)));
  const fighters = racers.map((r, i) => { const p = createPlayer(r); p.x -= i * apart; p.streak = streaks[r as CharacterName] ?? 0; p.losses = losses[r as CharacterName] ?? 0; return p; });
  const world: World = { map, fighters, brains: {}, platforms: newPlatforms(seed), projectiles: [], falcons: [], shut: SHOPS.map(() => 0), seed, sky, storm: newStorm(), ice: [], strikes: [], hits: [], breaks: [] };
  racers.forEach((r, i) => { if (r === 'Jonathan') fighters.push(createBuddy(i)); });
  if (dummy) for (const d of [createDummy(), createDummy(19, 395)]) world.brains[world.fighters.push(d.body) - 1] = d.brain;
  return world;
}

export function stepWorld(world: World, inputs: Input[]) {
  useMap(world.map);
  world.fighters.forEach((p, i) => {
    const input = p.follows >= 0 ? lead(world.fighters, i, world.platforms.broken) : world.brains[i] ? think(world.brains[i], p, i, world) : inputs[i] ?? NO_INPUT;
    if (input) step(p, input, world.platforms.broken, onIce(world, p));
  });
  world.ice = layIce(world.ice, world.fighters, world.platforms.broken);
  Object.assign(world, resolve(world.fighters));
  const flown = stepProjectiles(world.projectiles, world.fighters, world.platforms.broken);
  world.projectiles = flown.projectiles;
  const special = stepSpecials(world.falcons, world.fighters, world.seed);
  world.falcons = special.falcons;
  world.hits.push(...flown.hits, ...special.hits, ...stepWeather(world.sky, world.storm, world.fighters, world.seed));
  // Crossing on the same step shares the place
  const placed = world.fighters.filter((p) => p.place).length;
  for (const p of world.fighters) if (p.finished && !p.place) p.place = placed + 1;
  stepShops(world.fighters, world.shut, world.seed, world.storm.lost);
  // Sienna never breaks the way in front of Jonathan
  world.breaks = stepPlatforms(world.platforms, world.strikes.filter((s) => world.fighters[s.by].follows < 0), world.fighters);
}

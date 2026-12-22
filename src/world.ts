import type { CharacterName } from './characters.ts';
import type { Tally } from './tally.ts';
import { FAIR, newStorm, onIce, stepWeather, type Sky, type Storm } from './weather.ts';
import type { SkinName } from './characters.ts';
import { resolve, type Hit, type Strike } from './combat.ts';
import { createDummy, think, type Brain } from './dummy.ts';
import { SHOPS } from './level.ts';
import { newPlatforms, stepPlatforms, type Break, type PlatformState } from './platforms.ts';
import { stepProjectiles, type Projectile } from './projectiles.ts';
import { stepShops } from './shops.ts';
import { stepSpecials, type Falcon } from './specials.ts';
import { NO_INPUT, createPlayer, step, type Input, type Player } from './physics.ts';

// Everything in one race. Plain data that survives JSON, so it can be copied,
// compared or sent, and any device given the same inputs gets the same race.

export interface World {
  /** Racers first, in the order their inputs are given, then anything with a brain. */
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
  /** What happened on the latest step. */
  strikes: Strike[];
  hits: Hit[];
  breaks: Break[];
}

const LINE_UP = 16;

/** Fair weather unless told otherwise. Real races pass skyOf(seed). */
export function createWorld(racers: SkinName[], dummy = true, seed = 1, { streaks = {}, losses = {} }: Partial<Tally> = {}, sky = FAIR): World {
  // Lined up behind the start, so nobody begins inside anybody else
  const fighters = racers.map((r, i) => { const p = createPlayer(r); p.x -= i * LINE_UP; p.streak = streaks[r as CharacterName] ?? 0; p.losses = losses[r as CharacterName] ?? 0; return p; });
  const world: World = { fighters, brains: {}, platforms: newPlatforms(seed), projectiles: [], falcons: [], shut: SHOPS.map(() => 0), seed, sky, storm: newStorm(), strikes: [], hits: [], breaks: [] };
  if (dummy) {
    const d = createDummy();
    world.brains[world.fighters.push(d.body) - 1] = d.brain;
  }
  return world;
}

export function stepWorld(world: World, inputs: Input[]) {
  world.fighters.forEach((p, i) => step(p, world.brains[i] ? think(world.brains[i], p) : inputs[i] ?? NO_INPUT, world.platforms.broken, onIce(world.sky, world.seed, p)));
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
  world.breaks = stepPlatforms(world.platforms, world.strikes, world.fighters);
}

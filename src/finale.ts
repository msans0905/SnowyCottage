import { ROSTER, type CharacterName } from './characters.ts';
import { COTTAGE, GOAL_X, groundAt } from './level.ts';
import type { Wins } from './tally.ts';
import { createWorld, type World } from './world.ts';

// After a race: the result, then the winner goes into Mass's cottage while the others cheer,
// then the scoreboard, then back to choosing. The same on every screen.

/** Steps each part lasts. */
export const FINALE = { result: 110, enter: 340, board: 330 };
export const FINALE_TIME = FINALE.result + FINALE.enter + FINALE.board;

export interface Finale {
  /** The winners first, then everyone else. Only for show: nothing here is raced. */
  world: World;
  winners: CharacterName[];
  age: number;
  open: boolean;
  /** Where each winner has got to. */
  where: ('road' | 'deck' | 'doorway' | 'inside')[];
}

const ROAD = groundAt(COTTAGE.x), LEFT = COTTAGE.x - COTTAGE.half;
const STEPS = LEFT + COTTAGE.steps, DOOR = LEFT + COTTAGE.door, DECK = ROAD - COTTAGE.deck, SILL = ROAD - COTTAGE.sill, FROM = GOAL_X + 14;
/** Steps to the stairs, up them, along the deck, waving, and in. */
const WAIT = 24, WALK = 42, CLIMB = 28, CROSS = 33, WAVE = 44, ENTER = 16;
const AT_DOOR = WALK + CLIMB + CROSS, IN = AT_DOOR + WAVE + ENTER;
/** When the name goes up. */
export const ANNOUNCED = WAIT + AT_DOOR;
/** The middle of the view. */
export const FINALE_X = COTTAGE.x - 50;

export function newFinale(race: World, losses: Wins = {}): Finale {
  const racers = race.fighters.filter((f) => ROSTER.some((r) => r === f.character)), won = racers.filter((f) => f.place === 1), rest = racers.filter((f) => f.place !== 1);
  const cast = [...won, ...rest], world = createWorld(cast.map((f) => f.character), false, race.seed, { losses }, race.sky);
  world.fighters.forEach((p, i) => {
    const { place, bald, streak, finished } = cast[i], other = i - won.length;
    Object.assign(p, { place, bald, streak }, other < 0 ? { x: FROM, y: ROAD } : { x: STEPS + 40 + other * 19, y: ROAD, facing: -1, finished: finished && !p.losses });   // nothing to cheer about for whoever came last
  });
  return pose({ world, winners: won.map((f) => f.character as CharacterName), age: 0, open: false, where: [] });
}

export const stepFinale = (f: Finale) => { f.age++; pose(f); };

function pose(f: Finale): Finale {
  const n = f.winners.length, gap = Math.min(60, 100 / Math.max(1, n - 1));   // a shared win goes in one after another
  f.where = f.winners.map((_, i) => {
    const p = f.world.fighters[i], t = f.age - WAIT - i * gap;
    const to = (from: number, end: number, at: number, long: number) => from + (end - from) * Math.max(0, Math.min(1, (t - at) / long));
    p.finished = t >= AT_DOOR && t < AT_DOOR + WAVE;
    p.vx = (t > 0 && t < AT_DOOR) || (t >= AT_DOOR + WAVE && t < IN) ? 100 : 0;
    p.x = t < WALK + CLIMB ? to(FROM, STEPS, 0, WALK) : t < AT_DOOR + WAVE ? to(STEPS, DOOR, WALK + CLIMB, CROSS) : to(DOOR, DOOR + 22, AT_DOOR + WAVE, ENTER);
    p.y = t < WALK + CLIMB ? to(ROAD, DECK, WALK, CLIMB) : DECK + (SILL - DECK) / 3 * Math.floor(to(0, 3, AT_DOOR - 8, 8));
    return t < WALK + CLIMB ? 'road' : t < AT_DOOR + WAVE ? 'deck' : t < IN ? 'doorway' : 'inside';
  });
  f.open = n > 0 && f.age > WAIT + AT_DOOR - 14 && f.age < WAIT + (n - 1) * gap + IN + 10;
  return f;
}

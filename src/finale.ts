import { createBuddy } from './buddy.ts';
import { ROSTER, type CharacterName } from './characters.ts';
import { COTTAGE, GOAL_X, groundAt } from './level.ts';
import { createPlayer, type Player } from './physics.ts';
import type { Wins } from './tally.ts';
import { createWorld, type World } from './world.ts';

// After a race: the result, then the winner goes into Mass's cottage while the others cheer,
// then the scoreboard, then back to choosing. The same on every screen.

/** The pause before a race ends, once everyone is home. Nothing is shown for it. */
export const CLOSING = 180;
/** Steps each part lasts. */
export const FINALE = { result: 40, enter: 340, board: 330 };
export const FINALE_TIME = FINALE.result + FINALE.enter + FINALE.board;

type Goer = CharacterName | 'Sienna';

export interface Finale {
  /** The winners first, then everyone else. Only for show: nothing here is raced. */
  world: World;
  winners: CharacterName[];
  /** Everyone who goes in, in order: the winners, and Sienna behind Jonathan if they got home together. The first in world.fighters. */
  goers: Goer[];
  age: number;
  open: boolean;
  /** Where each of them has got to. */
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

/** How long after the one before each sets off, how far short of the door they stop to wave, and how long they need from there. */
const LINE = { most: 60, all: 100, sienna: 18 }, ASIDE = { back: 19, walk: 12 };

export function newFinale(race: World, losses: Wins = {}): Finale {
  const racers = race.fighters.filter((f) => ROSTER.some((r) => r === f.character)), won = racers.filter((f) => f.place === 1), rest = racers.filter((f) => f.place !== 1);
  // Sienna is only here if Jonathan got home with her still beside him
  const host = racers.find((f) => f.buddy && f.finished), her = race.fighters.find((f) => f.follows >= 0);
  const withHer = (list: Player[]) => list.flatMap((f) => (f === host && her ? [f, her] : [f]));
  const goers = withHer(won), cast = [...goers, ...withHer(rest)], others = cast.length - goers.length, gap = Math.min(19, Math.floor(180 / Math.max(1, others - 1)));
  const world = createWorld([], false, race.seed, { losses }, race.sky);
  world.fighters = cast.map((from, i) => {
    const { character, place, bald, streak, finished, buddy } = from, other = i - goers.length, lost = losses[character as CharacterName] ?? 0;
    const p = from === her ? { ...createBuddy(cast.indexOf(host!)), gone: 0 } : createPlayer(character);
    Object.assign(p, { place, bald, streak, losses: lost, buddy: from === host ? buddy : 0 });
    // nothing to cheer about for whoever came last, or for her beside him
    return Object.assign(p, other < 0 ? { x: FROM, y: ROAD } : { x: STEPS + 40 + other * gap, y: ROAD, facing: -1, finished: from === her ? !losses.Jonathan : finished && !lost });
  });
  return pose({ world, winners: won.map((f) => f.character as CharacterName), goers: goers.map((f) => f.character as Goer), age: 0, open: false, where: [] });
}

/** What goes up on the screen, and is read out: the names, then what they did. */
export function announcement({ goers, winners }: Finale): [names: string, did: string] {
  const did = goers.length > winners.length ? 'entered' : winners.length > 1 ? 'have entered' : 'has entered';
  return [goers.join(' and '), `${did} the cottage!`];
}

export const stepFinale = (f: Finale) => { f.age++; pose(f); };

function pose(f: Finale): Finale {
  const n = f.winners.length, gap = Math.min(LINE.most, LINE.all / Math.max(1, n - 1));   // a shared win goes in one after another
  let late = -gap;
  const lags = f.goers.map((name) => (name === 'Sienna' ? late + LINE.sienna : (late += gap)));
  f.where = f.goers.map((name, i) => {
    // Sienna stops beside Jonathan, so both of them wave before he goes in and she follows
    const p = f.world.fighters[i], t = f.age - WAIT - lags[i], beside = name === 'Sienna', stop = beside ? DOOR - ASIDE.back : DOOR, through = AT_DOOR + WAVE + (beside ? ASIDE.walk : 0);
    const to = (from: number, end: number, at: number, long: number) => from + (end - from) * Math.max(0, Math.min(1, (t - at) / long));
    p.finished = t >= AT_DOOR && t < AT_DOOR + WAVE;
    p.vx = (t > 0 && t < AT_DOOR) || (t >= AT_DOOR + WAVE && t < through + ENTER) ? 100 : 0;
    p.x = t < WALK + CLIMB ? to(FROM, STEPS, 0, WALK) : t < AT_DOOR + WAVE ? to(STEPS, stop, WALK + CLIMB, CROSS) : t < through ? to(stop, DOOR, AT_DOOR + WAVE, ASIDE.walk) : to(DOOR, DOOR + 22, through, ENTER);
    p.y = t < WALK + CLIMB ? to(ROAD, DECK, WALK, CLIMB) : DECK + (SILL - DECK) / 3 * Math.floor(to(0, 3, (beside ? through : AT_DOOR) - 8, 8));
    return t < WALK + CLIMB ? 'road' : t < through ? 'deck' : t < through + ENTER ? 'doorway' : 'inside';
  });
  const last = Math.max(0, ...lags.map((lag, i) => lag + (f.goers[i] === 'Sienna' ? ASIDE.walk : 0)));
  f.open = n > 0 && f.age > WAIT + AT_DOOR - 14 && f.age < WAIT + last + IN + 10;
  return f;
}

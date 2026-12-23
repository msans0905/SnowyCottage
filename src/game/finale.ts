import { createBuddy } from './buddy.ts';
import { ROSTER, type CharacterName } from './characters.ts';
import { JETTY, SEA } from '../maps/cuba.ts';
import { BOTS } from './rivals.ts';   // RIVALS
import { COTTAGE, MAPS } from '../maps/level.ts';
import { createPlayer, type Player } from './physics.ts';
import type { Wins } from './tally.ts';
import { createWorld, type World } from './world.ts';

// After a race: the result, then the winner goes into Mass's cottage, or off the jetty into the sea, while the others cheer,
// then the scoreboard, then back to choosing. The same on every screen.

/** The pause before a race ends, once everyone is home. Nothing is shown for it. */
export const CLOSING = 180;
/** Steps each part lasts. */
export const FINALE = { result: 40, enter: 340, board: 330 };
export const FINALE_TIME = FINALE.result + FINALE.enter + FINALE.board;

type Winner = CharacterName | (typeof BOTS)[number];   // RIVALS: only ever a CharacterName without them
type Goer = Winner | 'Sienna';

export interface Finale {
  /** The winners first, then everyone else. Only for show: nothing here is raced. */
  world: World;
  winners: Winner[];
  /** Everyone who goes in, in order: the winners, and Sienna behind Jonathan if they got home together. The first in world.fighters. */
  goers: Goer[];
  age: number;
  open: boolean;
  /** Where each of them has got to. */
  where: ('road' | 'deck' | 'doorway' | 'inside' | 'air' | 'sea')[];
}

const ROAD = MAPS.cottage.ground.at(-1)!.y, LEFT = COTTAGE.x - COTTAGE.half;
const STEPS = LEFT + COTTAGE.steps, DOOR = LEFT + COTTAGE.door, DECK = ROAD - COTTAGE.deck, SILL = ROAD - COTTAGE.sill, FROM = MAPS.cottage.goal + 14;
/** Steps to the stairs, up them, along the deck, waving, and in. */
const WAIT = 24, WALK = 42, CLIMB = 28, CROSS = 33, WAVE = 44, ENTER = 16;
const AT_DOOR = WALK + CLIMB + CROSS, IN = AT_DOOR + WAVE + ENTER;
/** When the name goes up. */
export const ANNOUNCED = WAIT + AT_DOOR;

/** In Cuba: where they set off from, the end of the jetty, how far out they land, and steps for the run, the leap and coming up again. Together the first two take as long as reaching the door. */
const SAND = 212, SHORE = MAPS.cuba.goal - 24, BRINK = JETTY.x + JETTY.w - 6, PLANKS = SAND - JETTY.up, OUT = 44, SPRINT = 65, LEAP = AT_DOOR - SPRINT, SURFACE = 34;
/** How far under the water their feet are once they are up again. */
const AFLOAT = 17;

/** How long after the one before each sets off, how far short of the door they stop to wave, and how long they need from there. */
const LINE = { most: 60, all: 100, sienna: 18 }, ASIDE = { back: 19, walk: 12 };

export function newFinale(race: World, losses: Wins = {}): Finale {
  const racers = race.fighters.filter((f) => [...ROSTER, ...BOTS].some((r) => r === f.character)), won = racers.filter((f) => f.place === 1), rest = racers.filter((f) => f.place !== 1);
  // Sienna is only here if Jonathan got home with her still beside him
  const host = racers.find((f) => f.buddy && f.finished), her = race.fighters.find((f) => f.follows >= 0);
  const withHer = (list: Player[]) => list.flatMap((f) => (f === host && her ? [f, her] : [f]));
  const goers = withHer(won), cast = [...goers, ...withHer(rest)], others = cast.length - goers.length, gap = Math.min(19, Math.floor(180 / Math.max(1, others - 1)));
  const world = createWorld([], false, race.seed, { losses }, race.sky, race.map), sea = race.map === 'cuba';
  world.fighters = cast.map((from, i) => {
    const { character, place, bald, streak, finished, buddy } = from, other = i - goers.length, lost = losses[character as CharacterName] ?? 0;
    const p = from === her ? { ...createBuddy(cast.indexOf(host!)), gone: 0 } : createPlayer(character);
    Object.assign(p, { place, bald, streak, losses: lost, buddy: from === host ? buddy : 0 });
    // nothing to cheer about for whoever came last, or for her beside him
    return Object.assign(p, other < 0 ? { x: sea ? SHORE : FROM, y: sea ? SAND : ROAD } : { x: sea ? SHORE - 20 - other * Math.min(gap, 14) : STEPS + 40 + other * gap, y: sea ? SAND : ROAD, facing: sea ? 1 : -1, finished: from === her ? !losses.Jonathan : finished && !lost });
  });
  return pose({ world, winners: won.map((f) => f.character as Winner), goers: goers.map((f) => f.character as Goer), age: 0, open: false, where: [] });
}

/** What goes up on the screen, and is read out: the names, then what they did. */
export function announcement({ goers, winners, world }: Finale): [names: string, did: string] {
  const { one, many, both } = MAPS[world.map].words;
  return [goers.join(' and '), goers.length > winners.length ? both : winners.length > 1 ? many : one];
}

export const stepFinale = (f: Finale) => { f.age++; pose(f); };

function pose(f: Finale): Finale {
  const n = f.winners.length, gap = Math.min(LINE.most, LINE.all / Math.max(1, n - 1));   // a shared win goes in one after another
  let late = -gap;
  const lags = f.goers.map((name) => (name === 'Sienna' ? late + LINE.sienna : (late += gap)));
  if (f.world.map === 'cuba') return dive(f, lags);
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

/** Along the sand, up onto the jetty, off the end of it, and up again in the sea. */
function dive(f: Finale, lags: number[]): Finale {
  const spread = Math.min(24, 110 / Math.max(1, f.goers.length));
  f.where = f.goers.map((_, i) => {
    // the first one in goes furthest out, so nobody lands on anybody
    const p = f.world.fighters[i], t = f.age - WAIT - lags[i], end = BRINK + OUT + (f.goers.length - 1 - i) * spread, share = (from: number, long: number) => Math.max(0, Math.min(1, (t - from) / long));
    const run = share(0, SPRINT), leap = share(SPRINT, LEAP), up = share(AT_DOOR, SURFACE), wet = t >= AT_DOOR, air = t > SPRINT && !wet;
    p.x = SHORE + (BRINK - SHORE) * run + (end - BRINK) * leap;
    const climb = Math.max(0, Math.min(1, (p.x - JETTY.x + 12) / 24));
    p.y = wet ? SEA + AFLOAT + 20 * 4 * up * (1 - up) + (up === 1 ? [0, 1, 2, 1][(f.age >> 4) & 3] : 0) : air ? PLANKS + (SEA + AFLOAT - PLANKS) * leap * leap - 26 * 4 * leap * (1 - leap) : SAND - JETTY.up * climb;
    p.vx = t > 0 && !wet ? 120 : 0; p.grounded = !air; p.vy = air ? (leap < 0.4 ? -150 : 150) : 0;
    p.finished = wet && up === 1;
    return wet ? 'sea' : air ? 'air' : climb ? 'deck' : 'road';
  });
  return f;
}

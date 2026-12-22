import type { CharacterName } from './characters.ts';

// Races won, and races won in a row. Both belong to the character, whoever is playing them.

export type Wins = Partial<Record<CharacterName, number>>;
/** losses are last places in a row. */
export interface Tally { wins: Wins; streaks: Wins; losses: Wins }
export const noTally = (): Tally => ({ wins: {}, streaks: {}, losses: {} });

/** Wins in a row that set a character alight, and how much faster it makes them. */
export const STREAK = { from: 3, pace: 1.1 };
export const onFire = (streak = 0) => streak >= STREAK.from;

/** The tally after a race. Losing ends a streak; sitting a race out does not. */
export function scoreRace({ wins, streaks, losses }: Tally, raced: { racer: CharacterName; won: boolean }[]): Tally {
  wins = { ...wins }; streaks = { ...streaks }; losses = { ...losses };
  for (const { racer, won } of raced) {
    if (won) { wins[racer] = (wins[racer] ?? 0) + 1; streaks[racer] = (streaks[racer] ?? 0) + 1; delete losses[racer]; }
    else delete streaks[racer];
  }
  return { wins, streaks, losses };
}

/** Who came last: the last one home, or whoever is furthest back if some never got there. Nobody, when racing alone or sharing first place. */
export function cameLast(racers: { place: number; x: number }[]): boolean[] {
  const back = Math.min(...racers.filter((f) => !f.place).map((f) => f.x)), worst = Math.max(...racers.map((f) => f.place));
  return racers.map((f) => racers.length > 1 && (back < Infinity ? !f.place && f.x === back : f.place === worst && worst > 1));
}

/** Once the race is over. Racing again without coming last ends it; sitting a race out does not. */
export function scoreLast(tally: Tally, raced: { racer: CharacterName; last: boolean }[]): Tally {
  const losses = { ...tally.losses };
  for (const { racer, last } of raced) if (last) losses[racer] = (losses[racer] ?? 0) + 1; else delete losses[racer];
  return { ...tally, losses };
}

/** Whether a racer smells: they came last in their latest race, and have not turned into something else for the moment. */
export const stinks = (p: { losses: number; hoops: number; rhino: number }) => p.losses > 0 && !p.hoops && !p.rhino;

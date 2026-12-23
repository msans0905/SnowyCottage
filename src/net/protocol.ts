import { ROSTER, type CharacterName } from '../game/characters.ts';
import type { Hit } from '../game/combat.ts';
import type { Projectile } from '../game/projectiles.ts';
import type { Sheet } from '../game/ice.ts';
import type { Falcon } from '../game/specials.ts';
import type { Break } from '../game/platforms.ts';
import { NO_INPUT, createPlayer, type Input, type Player } from '../game/physics.ts';
import type { Wins } from '../game/tally.ts';
import type { Sky, Storm } from '../game/weather.ts';
import { createWorld, type World } from '../game/world.ts';
import type { MapId } from '../maps/level.ts';

// What the host and the players' devices say to each other. Shared by both.

export const PATH = '/party';
/** One for every racer there is, so there is always somebody for everyone to be. It grows with the roster. */
export const MAX_PLAYERS = ROSTER.filter((r) => r !== 'Dev').length;   // DEV: he is not counted
/** Close code: the same player connected again somewhere else, so do not reconnect. */
export const REPLACED = 4001;
export const FULL = 4002;

export type Phase = 'lobby' | 'race' | 'over';

export type ToHost =
  | { t: 'pick'; racer: CharacterName }
  | { t: 'ready' }
  | { t: 'map'; map: MapId } | { t: 'start' } | { t: 'lobby' }   // host only
  | { t: 'in'; r: number; s: number; b: number };       // race number, input number, buttons

export interface Lobby {
  t: 'lobby'; phase: Phase;
  racers: CharacterName[];        // everyone connected
  me: CharacterName;
  slot: number;                   // my place in the race, or -1 when not in it
  host: boolean;
  map: MapId;                     // where the next race is, or this one
  address: string;
  /** Races won by each character since the host started, whoever was playing them. */
  wins: Wins;
  /** Races each has won in a row. */
  streaks: Wins;
  /** Races each has come last in, in a row. */
  losses: Wins;
  /** Who has locked in their racer. The race cannot start until everyone has. */
  ready: CharacterName[];
}
export interface Snapshot {
  t: 'snap'; r: number;
  count: number;                  // steps left of the countdown
  end: number;                    // steps left of the pause before the race ends, or 0 before that
  f: unknown[][]; p: [number, number, number][]; j: Projectile[]; k: Falcon[];
  c: number[];                    // how long each shop is shut
  map: MapId; seed: number; sky: Sky; w: Storm;
  ice: Sheet[];                   // what Plax has frozen
  a: number[];                    // last input used from each racer
  hits: Hit[]; breaks: Break[];   // since the snapshot before
}
export type ToPlayer = Lobby | Snapshot;

const BUTTONS = ['left', 'right', 'down', 'jump', 'punch', 'ult', 'dash'] as const;
export const toBits = (i: Input) => BUTTONS.reduce((n, k, b) => n | (i[k] ? 1 << b : 0), 0);
export function fromBits(n: number): Input {
  const i = { ...NO_INPUT };
  BUTTONS.forEach((k, b) => { i[k] = (n & (1 << b)) !== 0; });
  return i;
}

// Fighters travel as bare lists of values, in the order createPlayer sets them.
const KEYS = Object.keys(createPlayer()) as (keyof Player)[];
export const packFighter = (p: Player): unknown[] => KEYS.map((k) => (k === 'held' ? toBits(p.held) : p[k]));
export const unpackFighter = (v: unknown[]): Player =>
  Object.fromEntries(KEYS.map((k, i) => [k, k === 'held' ? fromBits(v[i] as number) : v[i]])) as unknown as Player;

export const packPlatforms = ({ platforms: { broken, damage } }: World) =>
  broken.flatMap((b, i): [number, number, number][] => (b > 0 || damage[i] ? [[i, b, damage[i]]] : []));

export function unpackWorld(s: Snapshot): World {
  const w = createWorld([], false, s.seed, {}, s.sky, s.map);   // the seed says which platforms this race has
  w.fighters = s.f.map(unpackFighter);
  for (const [i, b, d] of s.p) { w.platforms.broken[i] = b; w.platforms.damage[i] = d; }
  w.projectiles = s.j; w.falcons = s.k; w.shut = s.c; w.storm = s.w; w.ice = s.ice;
  return w;
}

import type { CharacterName } from './characters.ts';
import type { Hit } from './combat.ts';
import type { Projectile } from './projectiles.ts';
import type { Falcon } from './specials.ts';
import type { Break } from './platforms.ts';
import { NO_INPUT, createPlayer, type Input, type Player } from './physics.ts';
import { createWorld, type World } from './world.ts';

// What the host and the players' devices say to each other. Shared by both.

export const PATH = '/party';
export const MAX_PLAYERS = 11;   // the host and ten friends
/** Close code: the same player connected again somewhere else, so do not reconnect. */
export const REPLACED = 4001;
export const FULL = 4002;

export type Phase = 'lobby' | 'race' | 'over';

export type ToHost =
  | { t: 'pick'; racer: CharacterName }
  | { t: 'start' } | { t: 'lobby' }                     // host only
  | { t: 'in'; r: number; s: number; b: number };       // race number, input number, buttons

export interface Lobby {
  t: 'lobby'; phase: Phase;
  racers: CharacterName[];        // everyone connected
  me: CharacterName;
  slot: number;                   // my place in the race, or -1 when not in it
  host: boolean;
  address: string;
}
export interface Snapshot {
  t: 'snap'; r: number;
  count: number;                  // steps left of the countdown
  f: unknown[][]; p: [number, number, number][]; j: Projectile[]; k: Falcon[];
  seed: number;
  a: number[];                    // last input used from each racer
  hits: Hit[]; breaks: Break[];   // since the snapshot before
}
export type ToPlayer = Lobby | Snapshot;

const BUTTONS = ['left', 'right', 'down', 'jump', 'punch', 'ult'] as const;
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
  broken.flatMap((b, i): [number, number, number][] => (b || damage[i] ? [[i, b, damage[i]]] : []));

export function unpackWorld(s: Snapshot): World {
  const w = createWorld([], false);
  w.fighters = s.f.map(unpackFighter);
  for (const [i, b, d] of s.p) { w.platforms.broken[i] = b; w.platforms.damage[i] = d; }
  w.projectiles = s.j; w.falcons = s.k; w.seed = s.seed;
  return w;
}

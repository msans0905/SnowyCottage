import { ROSTER, type CharacterName } from '../src/game/characters.ts';
import type { Hit } from '../src/game/combat.ts';
import type { Break } from '../src/game/platforms.ts';
import { NO_INPUT } from '../src/game/physics.ts';
import { MAX_PLAYERS, fromBits, packFighter, packPlatforms, type Lobby, type Phase, type Snapshot, type ToPlayer } from '../src/net/protocol.ts';
import { CLOSING, FINALE_TIME } from '../src/game/finale.ts';
import { cameLast, noTally, scoreLast, scoreRace, type Tally } from '../src/game/tally.ts';
import { skyOf } from '../src/game/weather.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';
import { MAP_IDS, type MapId } from '../src/maps/level.ts';

// The party: who is in it, and the one true copy of the race. No sockets or
// timers here, so tests can run it directly.

export interface Member {
  token: string;
  racer: CharacterName;
  local: boolean;                 // on the host's own computer
  here: boolean;
  ready: boolean;                 // locked in for the next race
  slot: number;                   // place in the current race, or -1
  send: (m: string) => void;
  queue: { s: number; b: number }[];
  last: number; ack: number; quiet: number;
}

export const COUNTDOWN = 180;
/** Steps after the first finisher before the race ends for everyone. */
export const LAST_CALL = 60 * 45;
/** Inputs waiting before some are squeezed together to catch up. */
const BACKLOG = 4;
/** Steps without news before a racer lets go of their buttons. */
const SILENCE = 12;

export class Room {
  /** Tests that are not about the weather ask for a fair day. */
  static sky = skyOf;
  members: Member[] = [];
  phase: Phase = 'lobby';
  world: World | null = null;
  /** Where the next race is. The host chooses. */
  map: MapId = 'cottage';
  race = 0;
  count = 0;
  /** Kept until the host stops, through every race and whoever comes and goes. */
  tally: Tally = noTally();
  private scored = false;
  private ending = 0;
  private shown = 0;
  private steps = 0;
  private hits: Hit[] = [];
  private breaks: Break[] = [];
  readonly address: string;

  constructor(address = '') { this.address = address; }

  get host() { const here = this.members.filter((m) => m.here); return here.find((m) => m.local) ?? here[0]; }

  /** A returning player gets their old place back. Null when the party is full. */
  join(token: string, local: boolean, send: Member['send']): Member | null {
    let m = this.members.find((m) => m.token === token);
    if (m) Object.assign(m, { here: true, local, send, queue: [] });
    else {
      const racer = ROSTER.find((r) => r !== 'Dev' && !this.members.some((o) => o.racer === r));   // DEV
      if (this.members.length >= MAX_PLAYERS || !racer) return null;
      m = { token, racer, local, send, here: true, ready: false, slot: -1, queue: [], last: 0, ack: -1, quiet: 0 };
      this.members.push(m);
    }
    this.announce();
    return m;
  }

  leave(m: Member) {
    m.here = false; m.queue = [];
    if (m.slot < 0) this.members = this.members.filter((o) => o !== m);
    if (this.phase !== 'lobby' && !this.members.some((o) => o.here && o.slot >= 0)) this.toLobby();
    else this.announce();
  }

  /** Anything can arrive from the network, so every field is checked. */
  receive(m: Member, text: string) {
    let d: Record<string, unknown>;
    try { d = JSON.parse(text); } catch { return; }
    if (!d || typeof d !== 'object') return;
    if (d.t === 'in') {
      if (this.phase === 'lobby' || this.count || d.r !== this.race || m.slot < 0) return;
      const last = m.queue.at(-1)?.s ?? m.ack;
      if (Number.isSafeInteger(d.s) && Number.isInteger(d.b) && (d.s as number) > last && m.queue.length < 120) m.queue.push({ s: d.s as number, b: (d.b as number) & 127 });
    } else if (d.t === 'pick') {
      // DEV: only for whoever is on the host's computer
      const racer = ROSTER.find((r) => r === d.racer);
      if (racer && m.slot < 0 && !this.members.some((o) => o !== m && o.racer === racer) && racer !== m.racer && (racer !== 'Dev' || m.local)) { m.racer = racer; m.ready = false; }
      this.announce();
    } else if (d.t === 'ready') {
      if (m.slot < 0) m.ready = true;
      this.announce();
    } else if (d.t === 'map' && m === this.host && this.phase === 'lobby') {
      this.map = MAP_IDS.find((id) => id === d.map) ?? this.map;
      this.announce();
    } else if (d.t === 'start' && m === this.host && this.phase === 'lobby' && this.members.every((o) => o.ready)) this.start();
    else if (d.t === 'lobby' && m === this.host && this.phase !== 'lobby') this.toLobby();
  }

  private start() {
    this.members.forEach((m, i) => Object.assign(m, { slot: i, queue: [], last: 0, ack: -1, quiet: 0 }));
    const seed = Math.floor(Math.random() * 2 ** 31);
    this.world = createWorld(this.members.map((m) => m.racer), false, seed, this.tally, Room.sky(seed, this.map), this.map);
    this.phase = 'race'; this.race++; this.count = COUNTDOWN; this.ending = 0; this.scored = false; this.shown = 0; this.steps = 0; this.hits = []; this.breaks = [];
    this.announce();
    this.broadcast();
  }

  private toLobby() {
    this.phase = 'lobby'; this.world = null;
    this.members = this.members.filter((m) => m.here);
    for (const m of this.members) if (m.slot >= 0) { m.slot = -1; m.ready = false; }   // everyone chooses again
    this.announce();
  }

  private announce() {
    const here = this.members.filter((m) => m.here), racers = here.map((m) => m.racer), ready = here.filter((m) => m.ready).map((m) => m.racer), host = this.host;
    for (const m of this.members) if (m.here) {
      const lobby: Lobby = { t: 'lobby', phase: this.phase, racers, me: m.racer, slot: m.slot, host: m === host, map: this.map, address: this.address, ...this.tally, ready };
      m.send(JSON.stringify(lobby satisfies ToPlayer));
    }
  }

  /** The buttons one racer is holding this step. */
  private take(m: Member) {
    if (!m.here) return NO_INPUT;
    if (!m.queue.length) return fromBits(++m.quiet > SILENCE ? 0 : m.last);
    m.quiet = 0;
    let next = m.queue.shift()!, b = next.b;
    // Too far behind: play several as one, keeping every press
    while (m.queue.length > BACKLOG) { next = m.queue.shift()!; b |= next.b; }
    m.ack = next.s; m.last = next.b;
    return fromBits(b);
  }

  /** One 60th of a second. */
  tick() {
    if (!this.world) return;
    if (this.count) this.count--;
    else {
      const racing = this.members.filter((m) => m.slot >= 0).sort((a, b) => a.slot - b.slot);
      stepWorld(this.world, racing.map((m) => this.take(m)));
      this.hits.push(...this.world.hits); this.breaks.push(...this.world.breaks);
      if (this.phase === 'race') {
        const { fighters } = this.world;
        if (fighters.some((f) => f.finished)) this.ending++;
        if (!this.scored && fighters.some((f) => f.place === 1)) {
          this.scored = true;
          this.tally = scoreRace(this.tally, racing.map((m) => ({ racer: m.racer, won: fighters[m.slot].place === 1 })));
        }
        // with everyone home there is nobody to wait for, but it still counts down
        if (racing.every((m) => !m.here || fighters[m.slot].finished)) this.ending = Math.max(this.ending, LAST_CALL - CLOSING + 1);
        if (this.ending > LAST_CALL) {
          const last = cameLast(racing.map((m) => fighters[m.slot]));
          this.tally = scoreLast(this.tally, racing.map((m, i) => ({ racer: m.racer, last: last[i] })));
          this.phase = 'over'; this.announce();
        }
      } else if (++this.shown > FINALE_TIME) { this.toLobby(); return; }
    }
    if (++this.steps % 2 === 0) this.broadcast();
  }

  private broadcast() {
    const world = this.world!, racing = this.members.filter((m) => m.slot >= 0).sort((a, b) => a.slot - b.slot);
    const snap: Snapshot = {
      t: 'snap', r: this.race, count: this.count, end: this.phase === 'race' && this.ending > LAST_CALL - CLOSING ? LAST_CALL - this.ending + 1 : 0, f: world.fighters.map(packFighter), p: packPlatforms(world), j: world.projectiles, k: world.falcons, c: world.shut, map: world.map, seed: world.seed, sky: world.sky, w: world.storm, ice: world.ice,
      a: racing.map((m) => m.ack), hits: this.hits, breaks: this.breaks,
    };
    this.hits = []; this.breaks = [];
    const text = JSON.stringify(snap satisfies ToPlayer);
    for (const m of racing) if (m.here) m.send(text);
  }
}

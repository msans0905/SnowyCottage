import type { Hit } from '../game/combat.ts';
import { toBits, fromBits, unpackWorld, type Snapshot } from './protocol.ts';
import type { Break } from '../game/platforms.ts';
import type { Input } from '../game/physics.ts';
import { stepWorld, type World } from '../game/world.ts';

// Hides the delay. Your own buttons act at once on a local copy of the race.
// When the host's version arrives, the copy restarts from it and your buttons
// that the host had not seen yet are played again on top.

/** Stop guessing when this many inputs are unanswered: the connection has stalled. */
const STALL = 45;
/** A correction bigger than this is a jump, not something to glide over. */
const FAR = 60;

export class Predictor {
  world: World;
  count: number;
  end: number;
  readonly race: number;
  readonly me: number;
  private seq = 0;
  private pending: { s: number; b: number }[] = [];
  /** How far each fighter is drawn from where they are, fading to nothing. */
  private slip: { x: number; y: number }[];
  private hits: Hit[] = [];
  private breaks: Break[] = [];

  constructor(first: Snapshot, me: number) {
    this.world = unpackWorld(first); this.count = first.count; this.end = first.end; this.race = first.r; this.me = me;
    this.slip = this.world.fighters.map(() => ({ x: 0, y: 0 }));
  }

  accept(s: Snapshot) {
    const before = this.world.fighters;
    this.world = unpackWorld(s); this.count = s.count; this.end = s.end;
    this.hits.push(...s.hits); this.breaks.push(...s.breaks);
    this.pending = this.pending.filter((i) => i.s > s.a[this.me]);
    for (const i of this.pending) this.advance(i.b);
    this.world.fighters.forEach((f, i) => {
      const o = this.slip[i], x = o.x + before[i].x - f.x, y = o.y + before[i].y - f.y;
      this.slip[i] = Math.hypot(x, y) > FAR ? { x: 0, y: 0 } : { x, y };
    });
  }

  /** Everyone else is assumed to keep holding what they held last. */
  private advance(bits: number) {
    stepWorld(this.world, this.world.fighters.map((f, i) => (i === this.me ? fromBits(bits) : f.held)));
  }

  /** One local step. Returns what to send to the host, if anything. */
  step(input: Input) {
    for (const o of this.slip) {
      o.x *= 0.8; o.y *= 0.8;
      if (Math.abs(o.x) < 0.5) o.x = 0;
      if (Math.abs(o.y) < 0.5) o.y = 0;
    }
    if (this.count || this.pending.length >= STALL) return null;
    const i = { s: this.seq++, b: toBits(input) };
    this.pending.push(i);
    this.advance(i.b);
    return { t: 'in' as const, r: this.race, ...i };
  }

  /** The race as it should be drawn. Hits and breaks are the host's, handed out once. */
  view(): World {
    const { world, hits, breaks } = this;
    this.hits = []; this.breaks = [];
    return { ...world, hits, breaks, fighters: world.fighters.map((f, i) => ({ ...f, x: f.x + this.slip[i].x, y: f.y + this.slip[i].y })) };
  }
}

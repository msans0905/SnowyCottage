import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COUNTDOWN, LAST_CALL, Room, type Member } from '../server/room.ts';
import { ROSTER } from '../src/characters.ts';
import { GOAL_X } from '../src/level.ts';
import { NO_INPUT, createPlayer, type Input } from '../src/physics.ts';
import { Predictor } from '../src/predict.ts';
import { MAX_PLAYERS, fromBits, packFighter, toBits, unpackFighter, type Lobby, type ToPlayer } from '../src/protocol.ts';

/** A pretend device `lag` steps away from the host, in each direction. */
class Device {
  lobby!: Lobby; race: Predictor | null = null; member: Member; worst = 0;
  private inbox: { at: number; m: ToPlayer }[] = []; private outbox: { at: number; m: string }[] = [];
  private now = 0; readonly room: Room; readonly lag: number;
  constructor(room: Room, id: string, lag = 0, local = false) {
    this.room = room; this.lag = lag;
    this.member = room.join(id, local, (t) => this.inbox.push({ at: this.now + lag, m: JSON.parse(t) }))!;
    this.pump();
  }
  say(m: object) { this.room.receive(this.member, JSON.stringify(m)); }
  pump() {
    while (this.inbox[0]?.at <= this.now) {
      const { m } = this.inbox.shift()!;
      if (m.t === 'lobby') { this.lobby = m; if (m.phase === 'lobby') this.race = null; }
      else if (this.race?.race === m.r) this.race.accept(m); else this.race = new Predictor(m, this.lobby.slot);
    }
    while (this.outbox[0]?.at <= this.now) this.room.receive(this.member, this.outbox.shift()!.m);
  }
  step(input: Input) {
    this.now++; this.pump();
    const m = this.race?.step(input);
    if (m) this.outbox.push({ at: this.now + this.lag, m: JSON.stringify(m) });
  }
}
const mash = (racer: number, frame: number): Input => {
  const n = Math.imul((frame >> 3) + racer * 977 + 1, 2654435761) >>> 0;
  return { right: n % 5 < 4, left: n % 7 === 0, jump: (n >> 5) % 3 === 0, down: (n >> 9) % 6 === 0, punch: (n >> 13) % 2 === 0, ult: (n >> 17) % 5 === 0 };
};

test('fighters and buttons survive the trip', () => {
  const p = createPlayer('Seb'); p.held.punch = true; p.x = 205.1234567; p.struck = [1, 4];
  assert.deepEqual(unpackFighter(JSON.parse(JSON.stringify(packFighter(p)))), p);
  for (let n = 0; n < 64; n++) assert.equal(toBits(fromBits(n)), n);
});

test('the host and ten friends can join with different racers, a twelfth person cannot, and nobody can take a taken racer', () => {
  const room = new Room(), all = Array.from({ length: MAX_PLAYERS }, (_, i) => new Device(room, `p${i}`));
  assert.equal(new Set(room.members.map((m) => m.racer)).size, 11);
  assert.ok(ROSTER.length >= MAX_PLAYERS);
  assert.equal(room.join('one too many', false, () => {}), null);
  room.leave(all[3].member);
  const free = all[3].member.racer, wanted = all[1].member.racer;
  all[0].say({ t: 'pick', racer: wanted }); assert.notEqual(all[0].member.racer, wanted);
  all[0].say({ t: 'pick', racer: free }); assert.equal(all[0].member.racer, free);
});

test('only the host can start, and the host is the one on this computer', () => {
  const room = new Room(), guest = new Device(room, 'a'), host = new Device(room, 'b', 0, true);
  guest.pump(); host.pump();
  assert.ok(!guest.lobby.host && host.lobby.host);
  guest.say({ t: 'start' }); assert.equal(room.phase, 'lobby');
  host.say({ t: 'start' }); assert.equal(room.phase, 'race');
  for (let i = 0; i < COUNTDOWN; i++) room.tick();
  assert.equal(room.world!.fighters[0].frame, 0);
  room.tick(); assert.equal(room.world!.fighters[0].frame, 1);
});

test('nonsense from the network is ignored', () => {
  const room = new Room(), d = new Device(room, 'a');
  for (const t of ['', '{', 'null', '7', '[]', '{"t":"in"}', '{"t":"pick","racer":"__proto__"}', '{"t":"pick","racer":5}']) room.receive(d.member, t);
  d.say({ t: 'start' });
  for (let i = 0; i <= COUNTDOWN; i++) room.tick();
  for (const m of [{ s: 'x', b: 1 }, { s: 1e99, b: 1 }, { s: 1, b: 'y' }, { s: -5, b: 1 }]) d.say({ t: 'in', r: room.race, ...m });
  room.tick();
  assert.ok(Number.isFinite(room.world!.fighters[0].x));
});

test('eleven laggy devices race: own moves show at once, and all agree with the host after letting go', () => {
  const room = new Room(), all = Array.from({ length: MAX_PLAYERS }, (_, i) => new Device(room, `p${i}`, i % 4));
  all[0].say({ t: 'start' });
  let hits = 0;
  for (let f = 0; f < 2000; f++) { all.forEach((d, i) => d.step(f < 1700 ? mash(i, f) : NO_INPUT)); room.tick(); hits += room.world!.hits.length; }
  assert.ok(hits > 5);
  // devices run a little ahead of the host, so compare once everyone has landed and stopped
  assert.ok(room.world!.fighters.every((p) => p.grounded && !p.vx));
  for (const d of all) d.race!.world.fighters.forEach((f, i) => assert.ok(Math.hypot(f.x - room.world!.fighters[i].x, f.y - room.world!.fighters[i].y) < 0.001, `${d.member.token} sees ${i}`));

  const solo = new Room(), me = new Device(solo, 'me', 6);
  me.say({ t: 'start' });
  for (let i = 0; i < COUNTDOWN + 30; i++) { me.step(NO_INPUT); solo.tick(); }
  const x = me.race!.world.fighters[0].x;
  me.step({ ...NO_INPUT, right: true });
  assert.ok(me.race!.world.fighters[0].x > x && solo.world!.fighters[0].x === x);
});

test('a guess that matches the host is never corrected', () => {
  const room = new Room(), d = new Device(room, 'me', 3);
  d.say({ t: 'start' });
  for (let f = 0; f < 900; f++) {
    d.step(f < COUNTDOWN + 20 ? NO_INPUT : mash(3, f)); room.tick();
    if (!d.race) continue;
    const drawn = d.race.view().fighters[0], real = d.race!.world.fighters[0];
    assert.ok(Math.abs(drawn.x - real.x) < 4, `frame ${f}: ${drawn.x - real.x}`);
  }
});

test('dropping out leaves the racer standing, and coming back gives the same one', () => {
  const room = new Room(), a = new Device(room, 'a'), b = new Device(room, 'b');
  a.say({ t: 'start' });
  for (let f = 0; f < COUNTDOWN + 60; f++) { a.step(NO_INPUT); b.step({ ...NO_INPUT, right: true }); room.tick(); }
  const { racer } = b.member;
  room.leave(b.member);
  for (let f = 0; f < 60; f++) room.tick();
  const x = room.world!.fighters[1].x;
  for (let f = 0; f < 60; f++) room.tick();
  assert.equal(room.world!.fighters[1].x, x);
  const back = new Device(room, 'b');
  assert.ok(back.member.racer === racer && back.member.slot === 1 && back.lobby.slot === 1);
  const late = new Device(room, 'c');
  assert.equal(late.lobby.slot, -1);
});

test('places are given in order, and the race ends when all are home or time runs out', () => {
  const room = new Room(), a = new Device(room, 'a'); new Device(room, 'b');
  a.say({ t: 'start' });
  for (let f = 0; f <= COUNTDOWN; f++) room.tick();
  const [one, two] = room.world!.fighters, home = (p: typeof one) => Object.assign(p, { x: GOAL_X, y: 60 });
  home(two); room.tick(); room.tick();
  assert.ok(two.place === 1 && !one.place && room.phase === 'race');
  home(one); room.tick(); room.tick();
  assert.ok(one.place === 2 && (room.phase as string) === 'over');
  a.say({ t: 'lobby' }); assert.equal(room.phase, 'lobby');

  a.say({ t: 'start' });
  for (let f = 0; f <= COUNTDOWN; f++) room.tick();
  home(room.world!.fighters[0]);
  for (let f = 0; f < LAST_CALL + 5; f++) room.tick();
  assert.equal(room.phase, 'over');
});

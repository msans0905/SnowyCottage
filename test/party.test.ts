import { FAIR } from '../src/game/weather.ts';
import { createWorld, stepWorld } from '../src/game/world.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COUNTDOWN, LAST_CALL, Room, type Member } from '../server/room.ts';
import { ROSTER } from '../src/game/characters.ts';
import { groundAt, GOAL_X } from '../src/maps/level.ts';
import { NO_INPUT, createPlayer, type Input } from '../src/game/physics.ts';
import { Predictor } from '../src/net/predict.ts';
import { CLOSING, FINALE_TIME } from '../src/game/finale.ts';
import { MAX_PLAYERS, fromBits, packFighter, toBits, unpackFighter, type Lobby, type ToPlayer } from '../src/net/protocol.ts';

Room.sky = () => FAIR;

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
  return { right: n % 5 < 4, left: n % 7 === 0, jump: (n >> 5) % 3 === 0, down: (n >> 9) % 6 === 0, punch: (n >> 13) % 2 === 0, ult: (n >> 17) % 5 === 0, dash: (n >> 21) % 4 === 0 };
};

/** Everyone locks in, then the host starts. */
const start = (host: Device) => { for (const m of host.room.members) host.room.receive(m, '{"t":"ready"}'); host.say({ t: 'start' }); };

test('fighters and buttons survive the trip', () => {
  const p = createPlayer('Seb'); p.held.punch = true; p.x = 205.1234567; p.struck = [1, 4];
  assert.deepEqual(unpackFighter(JSON.parse(JSON.stringify(packFighter(p)))), p);
  for (let n = 0; n < 128; n++) assert.equal(toBits(fromBits(n)), n);
});

test('one person can join for every racer, each a different one, nobody more, and nobody can take a taken racer', () => {
  const room = new Room(), all = Array.from({ length: MAX_PLAYERS }, (_, i) => new Device(room, `p${i}`));
  assert.equal(new Set(room.members.map((m) => m.racer)).size, MAX_PLAYERS);
  assert.deepEqual(room.members.map((m) => m.racer), ROSTER.filter((r) => r !== 'Dev')); assert.equal(MAX_PLAYERS, 12);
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
  start(host); assert.equal(room.phase, 'race');
  for (let i = 0; i < COUNTDOWN; i++) room.tick();
  assert.equal(room.world!.fighters[0].frame, 0);
  room.tick(); assert.equal(room.world!.fighters[0].frame, 1);
});

test('nonsense from the network is ignored', () => {
  const room = new Room(), d = new Device(room, 'a');
  for (const t of ['', '{', 'null', '7', '[]', '{"t":"in"}', '{"t":"pick","racer":"__proto__"}', '{"t":"pick","racer":5}']) room.receive(d.member, t);
  start(d);
  for (let i = 0; i <= COUNTDOWN; i++) room.tick();
  for (const m of [{ s: 'x', b: 1 }, { s: 1e99, b: 1 }, { s: 1, b: 'y' }, { s: -5, b: 1 }]) d.say({ t: 'in', r: room.race, ...m });
  room.tick();
  assert.ok(Number.isFinite(room.world!.fighters[0].x));
});

test('a full party of laggy devices race: own moves show at once, and all agree with the host after letting go', () => {
  const room = new Room(), all = Array.from({ length: MAX_PLAYERS }, (_, i) => new Device(room, `p${i}`, i % 4));
  start(all[0]);
  let hits = 0;
  // long enough at the end for anyone bleeding, 10 seconds, to be out and back
  for (let f = 0; f < 2600; f++) { all.forEach((d, i) => d.step(f < 1700 ? mash(i, f) : NO_INPUT)); room.tick(); hits += room.world!.hits.length; }
  assert.ok(hits > 5);
  // devices run a little ahead of the host, so compare once everyone has landed and stopped
  assert.ok(room.world!.fighters.every((p) => p.grounded && !p.vx));
  for (const d of all) d.race!.world.fighters.forEach((f, i) => assert.ok(Math.hypot(f.x - room.world!.fighters[i].x, f.y - room.world!.fighters[i].y) < 0.001, `${d.member.token} sees ${i}`));

  const solo = new Room(), me = new Device(solo, 'me', 6);
  start(me);
  for (let i = 0; i < COUNTDOWN + 30; i++) { me.step(NO_INPUT); solo.tick(); }
  const x = me.race!.world.fighters[0].x;
  me.step({ ...NO_INPUT, right: true });
  assert.ok(me.race!.world.fighters[0].x > x && solo.world!.fighters[0].x === x);
});

test('a guess that matches the host is never corrected', () => {
  const room = new Room(), d = new Device(room, 'me', 3);
  start(d);
  for (let f = 0; f < 900; f++) {
    d.step(f < COUNTDOWN + 20 ? NO_INPUT : mash(3, f)); room.tick();
    if (!d.race) continue;
    const drawn = d.race.view().fighters[0], real = d.race!.world.fighters[0];
    assert.ok(Math.abs(drawn.x - real.x) < 4, `frame ${f}: ${drawn.x - real.x}`);
  }
});

test('dropping out leaves the racer standing, and coming back gives the same one', () => {
  const room = new Room(), a = new Device(room, 'a'), b = new Device(room, 'b');
  start(a);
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

/** The 3, 2, 1 once everyone is home. */
const closeRace = (room: Room) => { for (let f = 0; f < CLOSING + 1; f++) room.tick(); };

test('places are given in order, and the race ends when all are home or time runs out', () => {
  const room = new Room(), a = new Device(room, 'a'); new Device(room, 'b');
  start(a);
  for (let f = 0; f <= COUNTDOWN; f++) room.tick();
  const [one, two] = room.world!.fighters, home = (p: typeof one) => Object.assign(p, { x: GOAL_X, y: 60 });
  home(two); room.tick(); room.tick();
  assert.ok(two.place === 1 && !one.place && room.phase === 'race');
  home(one); room.tick(); room.tick(); assert.ok((room.phase as string) === 'race'); closeRace(room);
  assert.ok(one.place === 2 && (room.phase as string) === 'over');
  a.say({ t: 'lobby' }); assert.equal(room.phase, 'lobby');

  start(a);
  for (let f = 0; f <= COUNTDOWN; f++) room.tick();
  home(room.world!.fighters[0]);
  for (let f = 0; f < LAST_CALL + 5; f++) room.tick();
  assert.equal(room.phase, 'over');
});

test('each win is counted for the character, once a race, and kept for the whole session', () => {
  const room = new Room(), a = new Device(room, 'a'), b = new Device(room, 'b'), [one, two] = [a.member.racer, b.member.racer];
  const race = (winner: number, whole = true) => {
    start(a); for (let f = 0; f <= COUNTDOWN; f++) room.tick();
    const { fighters } = room.world!, home = (i: number) => { Object.assign(fighters[i], { x: GOAL_X, y: 60 }); room.tick(); room.tick(); };
    home(winner); if (whole) { home(1 - winner); closeRace(room); assert.equal(room.phase, 'over'); a.pump(); assert.deepEqual(a.lobby.wins, room.tally.wins); }
    for (let f = 0; f < 30; f++) room.tick();
    a.say({ t: 'lobby' }); a.pump(); b.pump();
  };
  assert.deepEqual(a.lobby.wins, {});
  race(1); assert.deepEqual(b.lobby.wins, { [two]: 1 });
  race(1); race(0); assert.deepEqual(b.lobby.wins, { [one]: 1, [two]: 2 });
  race(0, false); assert.deepEqual(b.lobby.wins, { [one]: 2, [two]: 2 }, 'a race ended early still has its winner');
  // someone else playing that character adds to the same tally
  room.leave(b.member); const c = new Device(room, 'c'); assert.equal(c.member.racer, two);
  race(1); c.pump(); assert.deepEqual(c.lobby.wins, { [one]: 2, [two]: 3 });
});

test('a race cannot start until everyone has locked in, and changing racer means locking in again', () => {
  const room = new Room(), a = new Device(room, 'a'), b = new Device(room, 'b'), free = ROSTER.find((r) => !room.members.some((m) => m.racer === r))!;
  a.say({ t: 'start' }); assert.equal(room.phase, 'lobby');
  a.say({ t: 'ready' }); a.say({ t: 'start' }); assert.equal(room.phase, 'lobby');
  a.pump(); assert.deepEqual(a.lobby.ready, [a.member.racer]);
  b.say({ t: 'ready' }); b.say({ t: 'pick', racer: free }); a.say({ t: 'start' }); assert.equal(room.phase, 'lobby');
  // a newcomer has to as well, but someone who leaves holds nobody up
  b.say({ t: 'ready' }); const c = new Device(room, 'c'); a.say({ t: 'start' }); assert.equal(room.phase, 'lobby');
  room.leave(c.member); a.say({ t: 'start' }); assert.equal(room.phase, 'race');
});

test('after the finale everyone is back choosing, with nobody locked in', () => {
  const room = new Room(), a = new Device(room, 'a'); new Device(room, 'b');
  start(a); for (let f = 0; f <= COUNTDOWN; f++) room.tick();
  for (const p of room.world!.fighters) Object.assign(p, { x: GOAL_X, y: 60 });
  while (room.phase === 'race') room.tick();
  assert.equal(room.phase, 'over');
  for (let f = 0; f < FINALE_TIME - 5; f++) room.tick();
  assert.equal(room.phase, 'over');
  for (let f = 0; f < 10; f++) room.tick();
  a.pump(); assert.equal(room.phase, 'lobby'); assert.deepEqual(a.lobby.ready, []); assert.equal(a.lobby.racers.length, 2);
});

test('three wins in a row make a character faster in the next race, on every device, until they lose', () => {
  const room = new Room(), a = new Device(room, 'a'), b = new Device(room, 'b'), two = b.member.racer;
  const race = (winner: number) => {
    start(a); for (let f = 0; f <= COUNTDOWN; f++) room.tick();
    a.pump(); const streaks = [room.world!, a.race!.world].map((w) => w.fighters[1].streak);
    for (const i of [winner, 1 - winner]) { Object.assign(room.world!.fighters[i], { x: GOAL_X, y: 60 }); room.tick(); room.tick(); }
    a.say({ t: 'lobby' }); a.pump(); b.pump();
    assert.equal(streaks[0], streaks[1]); return streaks[0];
  };
  assert.deepEqual([race(1), race(1), race(1), race(0), race(0)], [0, 1, 2, 3, 0]);
  assert.equal(a.lobby.streaks[two], undefined); assert.equal(a.lobby.wins[two], 3);
});

test('whoever comes last is marked for everyone, and starts the next race smelling on every device', () => {
  const room = new Room(), a = new Device(room, 'a'), b = new Device(room, 'b'), [one, two] = [a.member.racer, b.member.racer];
  const race = (winner: number, finish = true) => {
    start(a); for (let f = 0; f <= COUNTDOWN; f++) room.tick();
    a.pump(); const smell = [room.world!, a.race!.world].map((w) => w.fighters.map((f) => f.losses)); assert.deepEqual(smell[0], smell[1]);
    for (const i of finish ? [winner, 1 - winner] : [winner]) { Object.assign(room.world!.fighters[i], { x: GOAL_X, y: 60 }); room.tick(); room.tick(); }
    if (finish) closeRace(room);
    a.say({ t: 'lobby' }); a.pump(); b.pump(); return smell[0];
  };
  assert.deepEqual(race(0), [0, 0]); assert.deepEqual(a.lobby.losses, { [two]: 1 }); assert.deepEqual(b.lobby.losses, { [two]: 1 });
  assert.deepEqual(race(0), [0, 1]); assert.deepEqual(a.lobby.losses, { [two]: 2 });
  race(0, false); assert.deepEqual(a.lobby.losses, { [two]: 2 }, 'a race the host cut short has nobody last');
  race(1); assert.deepEqual(a.lobby.losses, { [one]: 1 });
});

// DEV
test('only whoever is on the host computer can pick the dev racer, who flies to the finish', () => {
  const room = new Room(), a = new Device(room, 'a', 0, true), b = new Device(room, 'b');
  b.say({ t: 'pick', racer: 'Dev' }); assert.notEqual(b.member.racer, 'Dev'); a.say({ t: 'pick', racer: 'Dev' }); assert.equal(a.member.racer, 'Dev');
  const w = createWorld(['Dev'], false), p = w.fighters[0]; let n = 0;
  stepWorld(w, [{ ...NO_INPUT, ult: true }]); assert.ok(p.flying);
  while (!p.finished && n++ < 60 * 8) stepWorld(w, [{ ...NO_INPUT, right: true }]);
  assert.ok(p.finished && !p.flying && n < 60 * 7, `${n}`); for (let i = 0; i < 120; i++) stepWorld(w, []); assert.ok(p.grounded);
});

test('a race ends 3 seconds after everyone is home, or when the time runs out', () => {
  const ends = (both: boolean) => {
    const room = new Room(), a = new Device(room, 'a', 0, true), b = new Device(room, 'b'), seen: number[] = []; start(a);
    for (let i = 0; i < COUNTDOWN + 5; i++) { a.step(NO_INPUT); b.step(NO_INPUT); room.tick(); }
    for (const p of room.world!.fighters.slice(0, both ? 2 : 1)) Object.assign(p, { x: GOAL_X + 5, y: groundAt(GOAL_X + 5) });
    let n = 0; while (room.phase === 'race' && n++ < LAST_CALL + 50) { room.tick(); a.step(NO_INPUT); const s = Math.ceil(a.race!.end / 60); if (s !== seen.at(-1)) seen.push(s); }
    for (let i = 0; i < 4; i++) { room.tick(); a.step(NO_INPUT); } assert.equal(a.race!.end, 0);
    return { n, seen: seen.filter(Boolean) };
  };
  const home = ends(true), late = ends(false);
  assert.deepEqual(home.seen, [3, 2, 1]); assert.deepEqual(late.seen, [3, 2, 1]); assert.ok(home.n >= CLOSING && home.n < CLOSING + 5, `${home.n}`); assert.ok(Math.abs(late.n - LAST_CALL) < 5, `${late.n}`);
});

test('only the host chooses the map, everyone hears of it, and the race is run there', () => {
  const room = new Room(), host = new Device(room, 'host', 0, true), guest = new Device(room, 'guest', 3);
  host.step(NO_INPUT); guest.step(NO_INPUT); assert.equal(host.lobby.map, 'cottage');
  guest.say({ t: 'map', map: 'cuba' }); host.step(NO_INPUT); assert.equal(host.lobby.map, 'cottage');
  host.say({ t: 'map', map: 'the moon' }); host.say({ t: 'map' }); host.step(NO_INPUT); assert.equal(host.lobby.map, 'cottage');
  host.say({ t: 'map', map: 'cuba' }); for (let i = 0; i < 6; i++) { host.step(NO_INPUT); guest.step(NO_INPUT); } assert.equal(guest.lobby.map, 'cuba');
  start(host); assert.equal(room.world!.map, 'cuba');
  for (let i = 0; i < COUNTDOWN + 400; i++) { room.tick(); host.step({ ...NO_INPUT, right: true, jump: i % 40 < 16 }); guest.step({ ...NO_INPUT, right: true, jump: i % 50 < 20 }); }
  host.say({ t: 'map', map: 'cottage' }); assert.equal(room.map, 'cuba', 'not in the middle of a race');
  assert.equal(guest.race!.view().map, 'cuba'); assert.ok(room.world!.fighters[0].x > 600);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOG_SPOTS } from '../src/game/dog.ts';
import { BANDITS, SERVE } from '../src/game/goods.ts';
import { chance } from '../src/game/chance.ts';
import { GOAL_X, PITS, SHOPS, START, floorAt, groundAt, indoors, spotOf, useMap } from '../src/maps/level.ts';
import { ICE, NO_INPUT, type Input } from '../src/game/physics.ts';
import { Room, COUNTDOWN } from '../server/room.ts';
import { unpackWorld, type Snapshot } from '../src/net/protocol.ts';
import { FIRE, LIGHTNING, TIMES, WEATHERS, WOOD, icePatches, skyOf, type Bolt, type Weather } from '../src/game/weather.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
const run = (w: World, n: number, input: Partial<Input> = {}) => { for (let i = 0; i < n; i++) stepWorld(w, [press(input)]); return w; };
const make = (weather: Weather, seed = 1, racers: ('Kai' | 'Mass' | 'Deez')[] = ['Kai', 'Mass']) => createWorld(racers, false, seed, {}, { time: 'day', weather });
const place = (w: World, i: number, x: number) => Object.assign(w.fighters[i], { x, y: groundAt(x), vx: 0, vy: 0, grounded: true });
/** A bolt about to land. */
const send = (w: World, b: Partial<Bolt>) => { w.storm.wait = 9999; w.storm.bolts = [{ id: 1, kind: 'far', at: -1, x: 0, y: 0, age: LIGHTNING.warn - 1, ...b }]; };

test('a third of races each are by day, evening and night; half are clear, and snow, rain and storms share the rest', () => {
  const n: Record<string, number> = {}, all = 30000;
  for (let i = 0; i < all; i++) { const { time, weather } = skyOf(Math.imul(i, 69621)); for (const k of [time, weather, `${time} ${weather}`]) n[k] = (n[k] ?? 0) + 1; }
  for (const t of TIMES) assert.ok(Math.abs(n[t] / all - 1 / 3) < 0.015, `${t} ${n[t]}`);
  for (const w of WEATHERS) { assert.ok(Math.abs(n[w] / all - (w === 'clear' ? 1 / 2 : 1 / 6)) < 0.015, `${w} ${n[w]}`); for (const t of TIMES) assert.ok(n[`${t} ${w}`] > all / 25); }
});

test('ice makes stopping and turning slower, only in the snow and only where it lies', () => {
  const sheet = icePatches(1).find((p) => p.w > 120)!, far = (weather: Weather, x: number) => { const w = make(weather); place(w, 1, 60); place(w, 0, x); w.fighters[0].vx = 138; run(w, 60); return w.fighters[0].x - x; };
  const on = sheet.x + 20, off = START.x + 20;
  assert.ok(far('snow', on) > far('clear', on) * 2 && far('snow', on) < 90); assert.equal(far('snow', off), far('clear', off)); assert.equal(far('rain', on), far('clear', on)); assert.ok(ICE.push < 1);
});

test('ice lies on level road, clear of the start, the finish and the run-up to every pit', () => {
  for (let seed = 1; seed < 40; seed++) {
    const all = icePatches(seed), total = all.reduce((n, p) => n + p.w, 0);
    assert.ok(total > 900 && total < 4500, `${total}`);
    for (const { x, w } of all) { assert.ok(x > START.x + 60 && x + w < GOAL_X); for (let i = -20; i < w + 60; i += 4) assert.notEqual(floorAt(x + i), Infinity); assert.equal(groundAt(x), groundAt(x + w)); }
  }
});

test('lightning strikes now and then in a storm, and never otherwise', () => {
  for (const weather of WEATHERS) { const w = make(weather); run(w, 60 * 60); assert.ok(weather === 'storm' ? w.storm.strikes >= 7 && w.storm.strikes <= 17 : !w.storm.strikes, `${weather} ${w.storm.strikes}`); }
});

test('about 1 strike in 100 takes a shopkeeper, and the rest are racers, wood and nothing in fair shares', () => {
  const n: Record<string, number> = { far: 0, racer: 0, wood: 0, keeper: 0 }; let all = 0;
  for (let seed = 1; seed <= 6000; seed++) { const w = make('storm', seed * 7919); place(w, 0, 1000); place(w, 1, 4300); w.storm.wait = 1; run(w, 1); n[w.storm.bolts[0].kind]++; all++; }
  assert.ok(Math.abs(n.keeper / all - 0.01) < 0.005, `${n.keeper}`);
  for (const k of ['far', 'racer', 'wood']) assert.ok(n[k] / all > 0.24 && n[k] / all < 0.44, `${k} ${n[k]}`);
});

test('a racer who is struck is stunned where they stand, along with anyone right beside them, unless something protects them', () => {
  const w = make('storm', 1, ['Kai', 'Mass', 'Deez']); [600, 608, 680].forEach((x, i) => place(w, i, x)); send(w, { kind: 'racer', at: 0 });
  run(w, 1); assert.deepEqual(w.fighters.map((p) => p.stun > 60), [true, true, false]); assert.ok(w.hits.every((h) => h.kind === 'bolt')); assert.equal(w.fighters[0].gone, 0);
  for (const set of [{ guard: 5 }, { character: 'Deez', rhino: 90 }, { ghost: 90, dash: 5 }] as const) { const s = make('storm'); place(s, 0, 600); Object.assign(s.fighters[0], set); send(s, { kind: 'racer', at: 0 }); run(s, 1); assert.ok(!s.fighters[0].stun, JSON.stringify(set)); }
});

test('struck wood burns for a while. Touching it burns a racer: stunned and thrown back, but never out', () => {
  const at = WOOD.findIndex((o) => o.y === groundAt(o.x) && o.x > 1000), { x, y } = WOOD[at], w = make('storm'), p = w.fighters[0];
  place(w, 1, 300); place(w, 0, x - 60); send(w, { kind: 'wood', at, x, y }); run(w, 1); assert.equal(w.storm.fires.length, 1);
  let n = 0; while (!p.burnt && n++ < 60) stepWorld(w, [press({ right: true })]);
  assert.ok(p.burnt && p.stun > 60 && !p.gone && w.hits.some((h) => h.kind === 'fire' && h.to === 0));
  run(w, 90); assert.ok(!p.stun && !p.gone && p.x < x - 20, `${p.x} ${x}`);
  run(w, FIRE.time); assert.equal(w.storm.fires.length, 0); assert.equal(p.burnt, 0);
  for (const set of [{ guard: 9999 }, { character: 'Deez', rhino: 200 }] as const) { const s = make('storm'); place(s, 1, 300); place(s, 0, x - 60); Object.assign(s.fighters[0], set); send(s, { kind: 'wood', at, x, y }); run(s, 60, { right: true }); assert.ok(!s.fighters[0].burnt && s.fighters[0].x > x); }
});

test('every fire can be jumped, burns from either side, and never throws anyone into a pit', () => {
  let boxes = 0;
  WOOD.forEach(({ x, y, deep }, at) => {
    assert.ok(!PITS.some((h) => x > h.x - 60 && x < h.x + h.w + 60));
    const foot = y + deep;
    if (foot !== groundAt(x) || groundAt(x - 70) !== foot || groundAt(x + 60) !== foot) return;
    if (deep) boxes++;
    const w = make('storm'), p = w.fighters[0]; place(w, 1, 60); place(w, 0, x - 70); send(w, { kind: 'wood', at, x, y }); run(w, 12);
    for (let i = 0; i < 90; i++) stepWorld(w, [press({ right: true, jump: p.x > x - 50 })]);
    assert.ok(!p.burnt && !p.gone && p.x > x + 20, `${x}: ${p.x}`);
    for (const side of [-1, 1]) {
      const s = make('storm'), q = s.fighters[0]; place(s, 1, 60); place(s, 0, x + side * 40); send(s, { kind: 'wood', at, x, y }); run(s, 12);
      let n = 0; while (!q.burnt && n++ < 50) stepWorld(s, [press(side < 0 ? { right: true } : { left: true })]);
      assert.ok(q.burnt, `${x} from ${side}`); run(s, 110); assert.ok(!q.gone && !q.dropping && q.grounded && (q.x - x) * side > 14, `${x} from ${side}: ${q.x}`);
    }
  });
  assert.ok(boxes && WOOD.filter((o) => o.deep).every((o) => o.y + o.deep === groundAt(o.x)));
});

test('a struck shopkeeper is gone for the race, and the other shops carry on', () => {
  let seed = 1; while (SHOPS.some((_, i) => chance(seed, 50, 0, i) < BANDITS.odds)) seed++;
  const w = make('storm', seed), p = w.fighters[0], at = (i: number) => { const s = spotOf(seed, i); Object.assign(p, { x: s.x + s.w / 2, y: s.y, vx: 0, vy: 0, grounded: true }); };
  place(w, 1, 60); send(w, { kind: 'keeper', at: 1 }); run(w, 1); assert.deepEqual(w.storm.lost, [1]);
  at(1); run(w, SERVE * 4); assert.ok(!p.served.length && !p.browse);
  at(0); run(w, SERVE + 2); assert.deepEqual(p.served, [0]);
});

test('the hour, the weather and the storm reach every device exactly', () => {
  let got: Snapshot | null = null; const room = new Room(), m = room.join('a', true, (t) => { const d = JSON.parse(t); if (d.t === 'snap') got = d; })!;
  room.join('b', false, () => {}); for (const o of room.members) room.receive(o, '{"t":"ready"}'); room.receive(m, '{"t":"start"}');
  assert.deepEqual(room.world!.sky, skyOf(room.world!.seed));
  room.world!.sky = { time: 'night', weather: 'storm' };
  for (let i = 0; i < COUNTDOWN + 1200; i++) { room.tick(); if (i % 2 === 1 && got) { const w = unpackWorld(JSON.parse(JSON.stringify(got))); assert.deepEqual(w.storm, room.world!.storm); assert.deepEqual(w.sky, room.world!.sky); } }
  assert.ok(room.world!.storm.strikes > 1);
});

test('it never snows in Cuba, and lightning cannot reach anyone or anything indoors', () => {
  for (let seed = 0; seed < 400; seed++) { const a = skyOf(seed), b = skyOf(seed, 'cuba'); assert.equal(a.time, b.time); assert.equal(b.weather, a.weather === 'snow' ? 'clear' : a.weather); }
  let struck = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const w = createWorld(['Kai'], false, seed, {}, { time: 'day', weather: 'storm' }, 'cuba');
    for (let i = 0; i < 1500; i++) { Object.assign(w.fighters[0], { x: 1000, y: groundAt(1000), vx: 0 }); stepWorld(w, []); struck += w.hits.length; for (const b of w.storm.bolts) assert.ok(b.kind === 'far' || !indoors(b.x), b.kind); }
  }
  assert.equal(struck, 0); assert.ok(WOOD.length > 10 && WOOD.every((o) => !indoors(o.x)) && DOG_SPOTS.every((x) => !indoors(x))); useMap('cottage');
});

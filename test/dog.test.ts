import assert from 'node:assert/strict';
import { test } from 'node:test';
import { APART, DOG_SPOTS, dogWeather, dogsNow, dogsOf } from '../src/game/dog.ts';
import { COTTAGE, MAPS, GOAL_X, PITS, SHOPS, START, floorAt, groundAt } from '../src/maps/level.ts';
import { LIGHTNING, TIMES, WEATHERS, newStorm, stepWeather, type Storm } from '../src/game/weather.ts';
import { createWorld, stepWorld } from '../src/game/world.ts';

test('Muttley is only on the road when rain is falling', () => {
  assert.deepEqual(WEATHERS.filter((weather) => dogWeather({ time: 'day', weather })), ['rain', 'storm']);   // the cottage goes by this too
  for (const time of TIMES) for (const weather of WEATHERS) for (let seed = 1; seed < 60; seed++) assert.equal(dogsOf({ time, weather }, seed).length > 0, weather === 'rain' || weather === 'storm');
});

test('there are 1, 2 or 3 of him, evenly likely, in every pose and all along the road', () => {
  const n = [0, 0, 0, 0], poses: Record<string, number> = {}, parts = [0, 0, 0, 0], all = 6000; let total = 0;
  for (let i = 1; i <= all; i++) {
    const dogs = dogsOf({ time: 'day', weather: 'rain' }, Math.imul(i, 69621)); n[dogs.length]++;
    dogs.forEach((d, k) => { total++; poses[d.pose] = (poses[d.pose] ?? 0) + 1; parts[Math.floor(d.x / (GOAL_X / 4))]++; for (const o of dogs.slice(0, k)) assert.ok(Math.abs(o.x - d.x) >= APART); });
  }
  for (const k of [1, 2, 3]) assert.ok(Math.abs(n[k] / all - 1 / 3) < 0.03, `${n}`);
  for (const p of ['sit', 'lie', 'sleep']) assert.ok(Math.abs(poses[p] / total - 1 / 3) < 0.03, p);
  for (const p of parts) assert.ok(p / total > 0.1, `${parts}`);
});

test('he is always on level road, clear of pits, counters, the start and the finish', () => {
  assert.ok(DOG_SPOTS.length > 80, `${DOG_SPOTS.length}`);
  for (const x of DOG_SPOTS) {
    assert.ok(x > START.x + 200 && x < GOAL_X - 150 && groundAt(x - 24) === groundAt(x + 24) && floorAt(x) !== Infinity && !PITS.some((h) => x > h.x - 40 && x < h.x + h.w + 40));
    for (const s of SHOPS) for (const o of s.spots) assert.ok(x < o.x - 40 || x > o.x + o.w + 40);
  }
  assert.ok(MAPS.cottage.dog > GOAL_X && MAPS.cottage.dog < COTTAGE.x);
});

const STORM = { time: 'day', weather: 'storm' } as const;
/** The storm just after its nth strike, at the moment Muttley may be struck. */
const moment = (seed: number, strikes: number, singed: number[] = []): Storm => { const s = { ...newStorm(), strikes, singed, wait: LIGHTNING.dog.after + 1 }; stepWeather(STORM, s, [], seed); return s; };

test('after each strike there is a separate 1 in 10 chance of a bolt for Muttley, and any of him may get it', () => {
  let n = 0; const all = 8000, which = [0, 0, 0];
  for (let i = 1; i <= all; i++) { const seed = Math.imul(i, 69621), { bolts } = moment(seed, 1 + (i % 9)); if (!bolts.length) continue; n++; assert.equal(bolts[0].kind, 'dog'); assert.equal(bolts[0].x, dogsOf(STORM, seed)[bolts[0].at].x); which[bolts[0].at]++; }
  assert.ok(Math.abs(n / all - 0.1) < 0.012, `${n}`); assert.ok(which.every((k) => k > n / 20), `${which}`);
});

test('it takes nothing from the other strikes, and only comes in a storm', () => {
  let dogs = 0;
  for (let seed = 1; seed < 40; seed++) {
    // the same race again, with every dog already struck
    const a = createWorld(['Kai', 'Mass'], false, seed, {}, STORM), b = createWorld(['Kai', 'Mass'], false, seed, {}, STORM), wet = createWorld(['Kai', 'Mass'], false, seed, {}, { time: 'day', weather: 'rain' });
    b.storm.singed = dogsOf(STORM, seed).map((d) => d.x);
    for (let i = 0; i < 1500; i++) { stepWorld(a, []); stepWorld(b, []); stepWorld(wet, []); assert.deepEqual(a.storm.bolts.filter((o) => o.kind !== 'dog'), b.storm.bolts); assert.ok(!wet.storm.bolts.length); }
    assert.deepEqual(a.fighters, b.fighters); assert.equal(new Set(a.storm.singed).size, a.storm.singed.length); dogs += a.storm.singed.length;
  }
  assert.ok(dogs > 3, `${dogs}`);
});

test('struck, he is awake and sad for the rest of the race, is never struck again, and nobody beside him is hurt', () => {
  let seed = 1; while (dogsOf(STORM, seed).length !== 1 || dogsOf(STORM, seed)[0].pose !== 'sleep') seed++;
  const [{ x }] = dogsOf(STORM, seed), w = createWorld(['Kai', 'Mass'], false, seed, {}, STORM);
  Object.assign(w.fighters[0], { x, y: groundAt(x), grounded: true }); w.storm.wait = 9999; w.storm.bolts = [{ id: -1, kind: 'dog', at: 0, x, y: groundAt(x), age: LIGHTNING.warn - 2 }];
  stepWorld(w, []); assert.ok(!dogsNow(w)[0].sad); stepWorld(w, []); assert.deepEqual(dogsNow(w), [{ x, pose: 'lie', sad: true }]); assert.equal(w.fighters[0].stun, 0);
  for (let i = 0; i < 600; i++) stepWorld(w, []);
  assert.deepEqual(JSON.parse(JSON.stringify(w.storm)), w.storm); assert.ok(dogsNow(w)[0].sad);
  for (let n = 1; n < 400; n++) assert.equal(moment(seed, n, [x]).bolts.length, 0);
});

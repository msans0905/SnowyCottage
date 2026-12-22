import assert from 'node:assert/strict';
import { test } from 'node:test';
import { APART, COTTAGE_DOG, DOG_SPOTS, dogWeather, dogsOf } from '../src/dog.ts';
import { COTTAGE, GOAL_X, PITS, SHOPS, START, floorAt, groundAt } from '../src/level.ts';
import { TIMES, WEATHERS } from '../src/weather.ts';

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
  assert.ok(COTTAGE_DOG > GOAL_X && COTTAGE_DOG < COTTAGE.x);
});

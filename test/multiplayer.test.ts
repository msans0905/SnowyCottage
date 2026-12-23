import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROSTER } from '../src/game/characters.ts';
import { groundAt } from '../src/maps/level.ts';
import { NO_INPUT, type Input } from '../src/game/physics.ts';
import { MAX_PLAYERS } from '../src/net/protocol.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

// What playing together on separate devices depends on.

/** Busy but repeatable button mashing, different for each racer. */
function mash(racer: number, frame: number): Input {
  const n = Math.imul((frame >> 3) + racer * 977 + 1, 2654435761) >>> 0;
  return { right: n % 5 < 4, left: n % 7 === 0, jump: (n >> 5) % 3 === 0, down: (n >> 9) % 6 === 0, punch: (n >> 13) % 2 === 0, ult: (n >> 17) % 5 === 0, dash: (n >> 21) % 4 === 0 };
}
const play = (w: World, from: number, to: number) => {
  for (let f = from; f < to; f++) stepWorld(w, ROSTER.map((_, i) => mash(i, f)));
  return w;
};
const copy = (w: World): World => JSON.parse(JSON.stringify(w));

test('a full party can share a race, and fighting really happens in it', () => {
  let hits = 0, falls = 0;
  const kinds = new Set<string>();
  for (const seed of [1, 2, 3, 4]) {
  const w = createWorld(ROSTER, true, seed);
  for (let f = 0; f < 60 * 60; f++) { play(w, f, f + 1); hits += w.hits.length; for (const h of w.hits) kinds.add(h.kind); falls += w.fighters.filter((p) => p.gone === 1).length; }
  for (const p of w.fighters) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.vx));
  }
  assert.ok(hits > 20 && falls > 0, `${hits} hits, ${falls} falls`);
  for (const k of ['punch', 'smash', 'scissors', 'huh', 'hat', 'rhino', 'falcon', 'group']) assert.ok(kinds.has(k), k);
});

test('two devices given the same inputs stay identical', () =>
  assert.deepEqual(play(createWorld(ROSTER), 0, 2400), play(createWorld(ROSTER), 0, 2400)));

test('a race sent as JSON part way through carries on exactly the same', () => {
  const here = createWorld(ROSTER);
  for (let f = 0; f < 2400; f += 400) {
    play(here, f, f + 400);
    const there = copy(here);
    // -0 becomes 0 in JSON, which changes nothing in play
    assert.ok(JSON.stringify(there) === JSON.stringify(here));
    assert.equal(JSON.stringify(play(there, f + 400, f + 600)), JSON.stringify(play(structuredClone(here), f + 400, f + 600)));
  }
});

test('everyone starts on the ground in their own spot, even with the same character', () => {
  const w = createWorld(Array(MAX_PLAYERS).fill('Mass'), false);
  assert.equal(new Set(w.fighters.map((p) => p.x)).size, MAX_PLAYERS);
  for (const p of w.fighters) assert.ok(p.x > 6 && p.y === groundAt(p.x));
});

test('a racer whose inputs stop arriving just stands there', () => {
  const w = createWorld(['Mass', 'Seb'], false), x = w.fighters[1].x;
  for (let f = 0; f < 60; f++) stepWorld(w, [{ ...NO_INPUT, right: true }]);
  assert.equal(w.fighters[1].x, x);
});

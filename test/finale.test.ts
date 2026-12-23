import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANNOUNCED, FINALE, announcement, newFinale, stepFinale } from '../src/game/finale.ts';
import { NO_INPUT, createPlayer, step } from '../src/game/physics.ts';
import { cameLast, noTally, onFire, scoreLast, scoreRace, stinks, type Tally } from '../src/game/tally.ts';
import { createWorld } from '../src/game/world.ts';
import { MAPS } from '../src/maps/level.ts';

const race = (places: number[]) => { const w = createWorld(['Kai', 'Seb', 'Gio'], true); places.forEach((place, i) => Object.assign(w.fighters[i], { place, finished: true })); return w; };

test('the winner walks into the cottage, the door shuts behind them, and the others stay outside', () => {
  const f = newFinale(race([2, 1, 3])), seen = new Set<string>(); let opened = 0;
  assert.deepEqual(f.winners, ['Seb']);
  assert.deepEqual(f.world.fighters.map((p) => p.character), ['Seb', 'Kai', 'Gio'], 'and no training dummy');
  const crowd = JSON.stringify(f.world.fighters.slice(1));
  for (let i = 0, x = f.world.fighters[0].x, y = f.world.fighters[0].y; i < FINALE.enter; i++) {
    stepFinale(f); const p = f.world.fighters[0]; seen.add(f.where[0]); if (f.open) opened++;
    assert.ok(Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 4, 'no jumps'); ({ x, y } = p);
    if (f.where[0] === 'doorway') assert.ok(f.open);
  }
  assert.deepEqual([...seen], ['road', 'deck', 'doorway', 'inside']);
  assert.ok(opened && !f.open && FINALE.enter - ANNOUNCED > 120, 'and time to read who it was');
  assert.equal(JSON.stringify(f.world.fighters.slice(1)), crowd);
});

test('a shared win takes both in', () => {
  const f = newFinale(race([1, 1, 3]));
  for (let i = 0; i < FINALE.enter; i++) stepFinale(f);
  assert.deepEqual(f.where, ['inside', 'inside']); assert.ok(!f.open);
});

/** Jonathan home in this place, with Sienna or without, and Kai in the other. */
const homeWith = (place: number, buddy: number) => { const w = createWorld(['Kai', 'Jonathan'], false); [3 - place, place].forEach((n, i) => Object.assign(w.fighters[i], { place: n, finished: true })); w.fighters[1].buddy = buddy; return w; };

test('Jonathan and Sienna go in together if he wins with her beside him', () => {
  const f = newFinale(homeWith(1, 200)), [j, s] = f.world.fighters; let together = 0;
  assert.deepEqual(f.world.fighters.map((p) => p.character), ['Jonathan', 'Sienna', 'Kai']); assert.deepEqual(announcement(f), ['Jonathan and Sienna', 'entered the cottage!']); assert.ok(j.buddy, 'still in his suit');
  for (let i = 0, x = [j.x, s.x], y = [j.y, s.y]; i < FINALE.enter; i++) {
    stepFinale(f); [j, s].forEach((p, k) => assert.ok(Math.abs(p.x - x[k]) < 4 && Math.abs(p.y - y[k]) < 4, 'no jumps')); x = [j.x, s.x]; y = [j.y, s.y];
    if (j.finished && s.finished) { together++; assert.ok(j.x - s.x > 14, 'side by side'); }
    if (f.where.includes('doorway')) assert.ok(f.open);
  }
  assert.ok(together > 20, `${together}`); assert.deepEqual(f.where, ['inside', 'inside']); assert.ok(!f.open);
});

test('without her he goes in alone, and if someone else wins she cheers outside with him', () => {
  const alone = newFinale(homeWith(1, 0)); assert.deepEqual(alone.goers, ['Jonathan']); assert.equal(alone.world.fighters.length, 2); assert.deepEqual(announcement(alone), ['Jonathan', 'has entered the cottage!']);
  const second = newFinale(homeWith(2, 200)); assert.deepEqual(second.goers, ['Kai']); assert.deepEqual(second.world.fighters.map((p) => [p.character, p.finished]), [['Kai', false], ['Jonathan', true], ['Sienna', true]]);
});

test('a streak is broken by losing, not by sitting out', () => {
  let t: Tally = noTally();
  const go = (...raced: [('Kai' | 'Seb' | 'Gio'), boolean][]) => { t = scoreRace(t, raced.map(([racer, won]) => ({ racer, won }))); };
  go(['Kai', true], ['Seb', false]); go(['Kai', true], ['Seb', false]); assert.ok(!onFire(t.streaks.Kai));
  go(['Seb', true], ['Gio', false]); go(['Kai', true], ['Seb', false]); assert.ok(onFire(t.streaks.Kai) && !t.streaks.Seb);
  go(['Kai', false], ['Gio', true]); assert.ok(!onFire(t.streaks.Kai)); assert.equal(t.wins.Kai, 3);
});

test('being on a streak of three is a tenth faster', () => {
  const speed = (streak: number) => { const p = Object.assign(createPlayer(), { streak }); for (let i = 0; i < 60; i++) step(p, { ...NO_INPUT, right: true }); return p.vx; };
  assert.equal(speed(2), speed(0)); assert.ok(Math.abs(speed(3) / speed(0) - 1.1) < 1e-9);
});

test('last is the last one home, or whoever is furthest back when some never got there', () => {
  const at = (...f: [place: number, x: number][]) => cameLast(f.map(([place, x]) => ({ place, x })));
  assert.deepEqual(at([1, 9000], [3, 9000], [2, 9000]), [false, true, false]);
  assert.deepEqual(at([1, 9000], [0, 4000], [0, 2500]), [false, false, true]);
  assert.deepEqual(at([1, 9000], [2, 9000], [2, 9000]), [false, true, true], 'shared');
  assert.deepEqual(at([1, 9000], [1, 9000]), [false, false], 'nobody loses a draw'); assert.deepEqual(at([1, 9000]), [false], 'or alone');
});

test('last places in a row are counted until the character races without coming last, and sitting out changes nothing', () => {
  let t = noTally(); const go = (...raced: ['Kai' | 'Seb' | 'Gio', boolean][]) => { t = scoreLast(t, raced.map(([racer, last]) => ({ racer, last }))); };
  go(['Kai', true], ['Seb', false]); go(['Kai', true], ['Seb', false]); go(['Seb', true], ['Gio', false]); assert.deepEqual(t.losses, { Kai: 2, Seb: 1 });
  go(['Kai', false], ['Seb', true]); assert.deepEqual(t.losses, { Seb: 2 });
  assert.deepEqual(scoreRace(t, [{ racer: 'Seb', won: true }]).losses, {}, 'winning is not losing, even if the race is cut short');
});

test('whoever came last does not cheer, and does not smell as a rhino or a star', () => {
  const f = newFinale(race([2, 1, 3]), { Gio: 1 }); assert.deepEqual(f.world.fighters.map((p) => [p.losses, p.finished]), [[0, false], [0, true], [1, false]]);
  const p = { losses: 1, hoops: 0, rhino: 0 }; assert.ok(stinks(p) && !stinks({ ...p, hoops: 5 }) && !stinks({ ...p, rhino: 5 }) && !stinks({ ...p, losses: 0 }));
});

test('in Cuba the winner runs down the jetty, dives in and comes up again, and nobody else gets wet', () => {
  const race = createWorld(['Kai', 'Seb', 'Gio'], true, 1, {}, undefined, 'cuba'); [2, 1, 3].forEach((place, i) => Object.assign(race.fighters[i], { place, finished: true }));
  const f = newFinale(race), seen = new Set<string>(), sea = MAPS.cuba.water[1]; assert.deepEqual(announcement(f), ['Seb', 'has jumped in the ocean!']);
  for (let i = 0, { x, y } = f.world.fighters[0]; i < FINALE.enter; i++) {
    stepFinale(f); const p = f.world.fighters[0]; seen.add(f.where[0]);
    assert.ok(Math.abs(p.x - x) < 6 && Math.abs(p.y - y) < 8, `no jumps: ${p.x - x} ${p.y - y} at ${i}`); ({ x, y } = p);
    if (i === ANNOUNCED) assert.ok(p.y > sea.y, 'in the water by the time the name is up');
  }
  assert.deepEqual([...seen], ['road', 'deck', 'air', 'sea']); assert.ok(f.world.fighters[0].finished, 'and waves');
  for (const p of f.world.fighters.slice(1)) assert.ok(p.x < sea.x);
});

test('two winners in Cuba both dive in, and come up apart', () => {
  const race = createWorld(['Kai', 'Seb'], false, 1, {}, undefined, 'cuba'); for (const p of race.fighters) Object.assign(p, { place: 1, finished: true });
  const f = newFinale(race); for (let i = 0; i < FINALE.enter; i++) stepFinale(f);
  assert.deepEqual(f.where, ['sea', 'sea']); assert.ok(Math.abs(f.world.fighters[0].x - f.world.fighters[1].x) > 14); assert.equal(announcement(f)[1], 'have jumped in the ocean!');
});

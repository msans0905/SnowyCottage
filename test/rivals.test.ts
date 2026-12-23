// RIVALS: temporary, like src/game/rivals.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newFinale, announcement } from '../src/game/finale.ts';
import { applyHit } from '../src/game/combat.ts';
import { NO_INPUT } from '../src/game/physics.ts';
import { BOTS, STAND, rivalry } from '../src/game/rivals.ts';
import { MAPS, MAP_IDS, groundAt, useMap, type MapId } from '../src/maps/level.ts';
import { FAIR, type Weather } from '../src/game/weather.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

const atStand = (map: MapId, seed = 5, weather: Weather = 'clear') => { const w = createWorld(['Kai'], true, seed, {}, { ...FAIR, weather }, map); w.fighters[0].x = STAND.x; return w; };
const steps = (w: World, n: number, input = NO_INPUT) => { for (let i = 0; i < n; i++) stepWorld(w, [input]); };
const bots = (w: World) => w.fighters.slice(1);

test('nobody starts a race at the stand by accident: not from the start line, running by, or stopping for less than a second', () => {
  const idle = createWorld(['Kai']); steps(idle, 300); assert.ok(!rivalry(idle)!.on);
  const by = atStand('cottage'); by.fighters[0].x = 40; steps(by, 200, { ...NO_INPUT, right: true }); assert.ok(!rivalry(by)!.on);
  const brief = atStand('cottage'); steps(brief, STAND.hold - 2); steps(brief, 40, { ...NO_INPUT, right: true }); steps(brief, 100); assert.ok(!rivalry(brief)!.on); assert.ok(bots(brief).every((b) => b.character === 'Dummy' && b.pace < 1));
  assert.equal(rivalry(createWorld(['Kai', 'Seb'], false)), null, 'and there is no stand in a party');
});

for (const id of MAP_IDS) test(`a second at the stand in ${MAPS[id].name} brings both dummies back to it, and they set off together after 3, 2, 1`, () => {
  const w = atStand(id); steps(w, STAND.hold); assert.ok(rivalry(w)!.on); assert.deepEqual(bots(w).map((b) => b.character), [...BOTS]);
  steps(w, STAND.count - 1); for (const b of bots(w)) { assert.ok(b.x < STAND.x && !b.vx && b.facing === 1, `waiting at ${b.x}`); }
  steps(w, 60); for (const b of bots(w)) assert.ok(b.x > STAND.x + 40);
});

for (const id of MAP_IDS) test(`both bots reach the end of ${MAPS[id].name} in good time, in any weather, and even when they are hit every 7 seconds`, () => {
  for (const weather of ['clear', 'snow', 'storm'] as Weather[]) for (const knocks of [0, 1]) {
    const w = atStand(id, 11 + knocks, weather); steps(w, STAND.hold + STAND.count);
    for (let i = 0; i < 60 * 110 && bots(w).some((b) => !b.finished); i++) { if (knocks && i % 420 === 419) for (const b of bots(w)) if (!b.gone && !b.guard && !b.finished) applyHit(b, 'punch', 1, -1); stepWorld(w, [NO_INPUT]); }
    assert.deepEqual(bots(w).map((b) => b.place).sort(), [1, 2], `${weather} ${knocks} ${bots(w).map((b) => Math.round(b.x))}`);
  }
});

test('the same race is run the same way twice', () => { const go = () => { const w = atStand('cuba'); steps(w, 1500); return w; }; assert.deepEqual(go(), go()); });

test('a bot that wins goes into the cottage, with the racer it beat looking on', () => {
  const w = atStand('cottage'); steps(w, STAND.hold); w.fighters.forEach((p, i) => Object.assign(p, { finished: true, place: [2, 1, 3][i] }));
  const f = newFinale(w); assert.deepEqual(f.world.fighters.map((p) => p.character), ['Bot 1', 'Kai', 'Bot 2']); assert.deepEqual(announcement(f), ['Bot 1', 'has entered the cottage!']);
  useMap('cottage'); assert.equal(groundAt(STAND.x), groundAt(MAPS.cottage.start.x));
});

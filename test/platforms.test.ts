import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVEL_WIDTH, PITS, PLATFORMS, MAPS, MAP_IDS, floorAt, groundAt, useMap, type MapId, type PlatformKind } from '../src/maps/level.ts';
import { CHARGE, NO_INPUT, RESPAWN, returnX, type Input } from '../src/game/physics.ts';
import { REGROW, TOUGHNESS } from '../src/game/platforms.ts';
import { createWorld, stepWorld } from '../src/game/world.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
const find = (kind: PlatformKind) => PLATFORMS.findIndex((f) => f.kind === kind && !f.part && (kind !== 'ledge' || floorAt(f.x + f.w / 2) < Infinity));
function standing(x: number, y: number, map: MapId = 'cottage') {
  const w = createWorld(['Mass'], false, 1, {}, undefined, map);
  Object.assign(w.fighters[0], { x, y });
  return w;
}

for (const kind of ['ledge', 'bridge'] as const) test(`a smash breaks the ${kind} it lands on, and it grows back`, () => {
  const i = find(kind), f = PLATFORMS[i], w = standing(f.x + f.w / 2, f.y - 50), p = w.fighters[0];
  p.grounded = false;
  let broke = 0, frames = 0;
  for (; frames < 60 && !broke; frames++) { stepWorld(w, [press({ down: true })]); broke += w.breaks.filter((b) => b.platform === i).length; }
  assert.equal(broke, 1);
  assert.equal(p.y, f.y);
  for (let k = 0; k < 20; k++) stepWorld(w, []);
  assert.ok(p.y > f.y, 'the racer falls through');
  for (let k = 0; k < REGROW; k++) stepWorld(w, []);
  assert.equal(w.platforms.broken[i], 0);
});

test('three separate punches break an ice pillar, not one or two', () => {
  const i = find('ledge'), ledge = PLATFORMS[i], w = standing(ledge.x + 2, groundAt(ledge.x + 2)), p = w.fighters[0];
  assert.equal(TOUGHNESS, 3);
  for (let n = 1; n <= 3; n++) {
    for (let k = 0; k < 20; k++) { p.x = ledge.x + 2; stepWorld(w, [press({ punch: k < 2 })]); }
    assert.equal(w.platforms.broken[i] > 0, n === 3, `after ${n}`);
    assert.equal(w.platforms.damage[i], n % 3);
  }
});

test('racers can break one together', () => {
  const i = find('ledge'), f = PLATFORMS[i], w = createWorld(['Mass', 'Seb'], false);
  w.fighters.forEach((p, k) => Object.assign(p, { x: k ? f.x + f.w - 2 : f.x + 2, y: groundAt(f.x), facing: k ? -1 : 1, guard: 999 }));
  for (let k = 0; k < 40; k++) stepWorld(w, [press({ punch: k % 20 < 2 }), press({ punch: k < 2 })]);
  assert.ok(w.platforms.broken[i] > 0);
});

test('a charged punch damages the bridge underfoot, a plain one does not', () => {
  const b = PLATFORMS[find('bridge')];
  for (const [hold, breaks] of [[2, false], [CHARGE.red + 2, true]] as const) {
    const w = standing(b.x + 20, b.y);
    for (let i = 0; i < hold + 10; i++) stepWorld(w, [press({ punch: i < hold })]);
    assert.equal(w.platforms.damage.some((n) => n > 0), breaks);
    assert.ok(!w.platforms.broken.some((n) => n > 0));
  }
});

test('planks and roofs cannot be broken', () => {
  for (const kind of ['plank', 'roof', 'crates', 'awning'] as const) {
    const f = PLATFORMS[find(kind)], w = standing(f.x + f.w / 2, f.y - 40);
    w.fighters[0].grounded = false;
    for (let i = 0; i < 40; i++) stepWorld(w, [press({ down: true })]);
    assert.ok(!w.platforms.broken.some((n) => n > 0));
    assert.equal(w.fighters[0].y, f.y);
  }
});

for (const id of MAP_IDS) test(`falling in any pit in ${MAPS[id].name} drops the racer from the sky 1 second later, before that pit, whatever they hold`, () => {
  useMap(id);
  assert.equal(RESPAWN.wait, 60);
  for (const h of PITS) for (const hold of [{}, { right: true }, { right: true, jump: true }]) {
    const w = standing(h.x + h.w / 2, groundAt(h.x) + 30, id), p = w.fighters[0];
    p.grounded = false;
    for (let i = 0; !p.gone && i < 120; i++) stepWorld(w, []);
    assert.ok(p.gone, `pit at ${h.x}`);
    const x = p.x;
    assert.ok(x <= h.x - 18 && x > h.x - 60, `${x} for the pit at ${h.x}`);
    for (let k = 0; k < 59; k++) stepWorld(w, [press({ right: true })]);
    assert.equal(p.gone, 1);
    stepWorld(w, []);
    assert.ok(p.dropping && p.guard > 0);
    // tapping right over and over is a dash, which must not work either
    for (let k = 0; p.dropping && k < 60; k++) stepWorld(w, [press(k % 4 < 2 ? hold : {})]);
    assert.ok(p.grounded && !p.gone && p.x === x);
  }
});

for (const id of MAP_IDS) test(`being knocked back into a pit in ${MAPS[id].name} from the far side also comes back before it`, () => {
  useMap(id);
  for (const h of PITS) {
    const far = h.x + h.w + 20, w = standing(far, groundAt(far), id), p = w.fighters[0];
    for (let i = 0; !p.gone && i < 200; i++) stepWorld(w, [press({ left: true })]);
    assert.ok(p.gone && p.x < h.x, `pit at ${h.x}`);
  }
});

test('nobody anywhere comes back ahead of where they were lost', () => {
  for (const id of MAP_IDS) { useMap(id);
  for (let x = 30; x < LEVEL_WIDTH; x += 7) { const to = returnX(x); assert.ok(to <= x && floorAt(to) < Infinity, `${x} to ${to}`); } }
});

test('the glass bridge in Cuba breaks like ice, and grows back', () => {
  useMap('cuba');
  const i = PLATFORMS.findIndex((f) => f.kind === 'glass'), f = PLATFORMS[i], w = standing(f.x + f.w / 2, f.y - 50, 'cuba'); w.fighters[0].grounded = false;
  for (let k = 0; k < 60 && !w.platforms.broken[i]; k++) stepWorld(w, [press({ down: true })]);
  assert.ok(w.platforms.broken[i] > 0); for (let k = 0; k <= REGROW; k++) stepWorld(w, []); assert.equal(w.platforms.broken[i], 0);
});

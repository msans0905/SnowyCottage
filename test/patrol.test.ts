import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PITS, PLATFORMS, groundAt } from '../src/maps/level.ts';
import { beside, newAgent, runOff } from '../src/game/patrol.ts';
import { createPlayer } from '../src/game/physics.ts';

const none: number[] = PLATFORMS.map(() => 0);

test('an agent who searched someone up high falls to the road and runs off along it', () => {
  const f = PLATFORMS.find((o) => o.kind === 'plank' && o.x > 2800 && !o.part)!, o = newAgent(f.x + f.w - 4, f.y); let fell = false;
  for (let i = 0; i < 90; i++) { const { y } = o; assert.ok(runOff(o, none)); if (o.y > y) fell = true; }
  assert.ok(fell && o.grounded && o.y === groundAt(o.x) && o.x > f.x + 80, `${o.x} ${o.y}`);
});

test('he hops up a step, falls into a pit, and is knocked about by punches and fire', () => {
  const up = newAgent(500, groundAt(500)); for (let i = 0; i < 90; i++) assert.ok(runOff(up, none)); assert.ok(up.x > 580 && up.y === groundAt(up.x));
  const o = newAgent(PITS[0].x - 60, groundAt(PITS[0].x - 60)); let n = 0; while (runOff(o, none)) assert.ok(n++ < 120);
  const hit = newAgent(700, groundAt(700)); runOff(hit, none, [{ by: 0, kind: 'punch', power: 0, box: { x: 690, y: hit.y - 20, w: 20, h: 14 } }]); assert.ok(hit.stun);
  const hot = newAgent(700, groundAt(700)); runOff(hot, none, [], [{ id: 1, x: 702, y: hot.y, half: 14, deep: 0, left: 200 }]); assert.ok(hot.stun && hot.burnt && hot.vx > 0);
});

test('he stands on the same thing as whoever he searches, never on air beside it', () => {
  for (const f of PLATFORMS.filter((o) => o.w > 32 && !o.part)) for (const x of [f.x + 2, f.x + f.w / 2, f.x + f.w - 2]) {
    const at = beside(Object.assign(createPlayer(), { x, y: f.y }), none); assert.ok(PLATFORMS.some((o) => o.y === at.y && at.x > o.x && at.x < o.x + o.w), `${f.kind} ${f.x}`);
  }
});

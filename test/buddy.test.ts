import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AWAY } from '../src/game/buddy.ts';
import { ROSTER, type SkinName } from '../src/game/characters.ts';
import { GOAL_X, PITS, groundAt } from '../src/maps/level.ts';
import { NO_INPUT, type Input } from '../src/game/physics.ts';
import { MAX_PLAYERS } from '../src/net/protocol.ts';
import { BUDDY, PHONE } from '../src/game/ultimates.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

/** Jonathan at 700 with Sienna beside him, and others standing this far from him. */
function called(gaps: number[] = [], others: SkinName[] = ['Mass', 'Seb', 'Kai']) {
  const w = createWorld(['Jonathan', ...others.slice(0, gaps.length)], false);
  w.fighters.forEach((p, i) => { if (p.follows < 0) Object.assign(p, { x: 700 + (i ? gaps[i - 1] : 0), y: groundAt(700) }); });
  w.fighters[0].buddy = BUDDY.time; stepWorld(w, []);
  return { w, j: w.fighters[0], s: w.fighters.at(-1)!, go: (n: number, o: Partial<Input> = {}) => { for (let i = 0; i < n; i++) stepWorld(w, [{ ...NO_INPUT, ...o }]); } };
}

test('nobody can choose Sienna, and she takes nobody\'s place', () => {
  assert.ok(!(ROSTER as string[]).includes('Sienna')); assert.equal(MAX_PLAYERS, ROSTER.length - 1);   // DEV
  assert.equal(createWorld(['Kai', 'Mass'], false).fighters.length, 2);
  const w = createWorld(['Kai', 'Jonathan', 'Mass'], false); assert.deepEqual(w.fighters.map((p) => p.character), ['Kai', 'Jonathan', 'Mass', 'Sienna']);
  for (let i = 0; i < 100; i++) stepWorld(w, []); assert.equal(w.fighters[3].gone, AWAY, 'not until he calls');
});

test('Shift brings her for 12 seconds, he runs 15% faster meanwhile, and then the wait starts', () => {
  const w = createWorld(['Jonathan'], false), [j, s] = w.fighters; j.x = 260;
  const go = (n: number, o: Partial<Input> = {}) => { for (let i = 0; i < n; i++) stepWorld(w, [{ ...NO_INPUT, ...o }]); };
  go(2, { ult: true }); go(20); assert.ok(j.buddy > 0 && !s.gone && s.x < j.x && s.x > j.x - 60);
  go(40, { right: true }); assert.ok(Math.abs(j.vx - 138 * 1.15) < 1, `${j.vx}`);
  go(BUDDY.time - 80); assert.ok(j.buddy > 0 && j.ultWait > 280); go(60); assert.ok(!j.buddy && s.gone === AWAY && j.ultWait < 300 && s.grounded && !s.vx);
  go(40, { right: true }); assert.ok(Math.abs(j.vx - 138) < 1);
});

test('she follows a little behind him, stopping when he does', () => {
  const { j, s, go } = called(); go(90, { right: true }); assert.ok(s.x < j.x && j.x - s.x < 90, `${j.x - s.x}`);
  go(70); assert.ok(Math.abs(j.x - s.x - BUDDY.behind) < 14 && Math.abs(s.vx) < 1, `${j.x - s.x}`);
});

test('she goes for the nearest rival in range and punches them, never Jonathan, and he cannot hurt her', () => {
  assert.ok(BUDDY.reach > PHONE.reach);
  const { w, j, s, go } = called([60, -75]); let mine = 0; const hit = new Set<number>();
  for (let i = 0; i < 400; i++) { go(1, { punch: i % 40 < 2 }); for (const h of w.hits) { if (h.by === 3) hit.add(h.to); if ((h.by === 3 && h.to === 0) || (h.by === 0 && h.to === 3)) mine++; } }
  assert.ok(hit.size > 0); assert.equal(mine, 0); assert.ok(!j.stun && !s.stun);
  const far = called([BUDDY.reach + 60]); far.go(60); assert.equal(far.s.foe, -1); assert.equal(far.w.fighters[1].stun, 0);
});

test('she stays after someone who gets out of range, until someone else is nearer', () => {
  const { w, s, go } = called([70, 400]), [, a, b] = w.fighters; go(3); assert.equal(s.foe, 1);
  a.x = s.x + BUDDY.reach + 40; go(1); assert.equal(s.foe, 1, 'escaped, but still the one');
  b.x = s.x - 50; go(1); assert.equal(s.foe, 2); a.x = s.x + 90; go(1); assert.equal(s.foe, 2, 'further away than the one she has');
});

test('once Jonathan is about off the screen she drops it and is back beside him', () => {
  const { w, j, s, go } = called([60]); go(3); assert.equal(s.foe, 1); w.fighters[1].x = 1200; j.x = s.x + BUDDY.leash + 5; go(1); assert.ok(s.gone);
  go(BUDDY.back); assert.ok(!s.gone && Math.abs(s.x - j.x) < 60); assert.equal(s.foe as number, -1);
});

test('lost in a pit or put out, she is back with him in under half a second', () => {
  assert.ok(BUDDY.back < 30);
  const { j, s, go } = called(), pit = PITS[0]; j.x = pit.x - 40; j.y = groundAt(j.x); Object.assign(s, { x: pit.x + pit.w / 2, y: groundAt(pit.x) + 85, vy: 400, grounded: false, airJumps: 0 });
  let n = 0; while (!s.gone && n++ < 20) go(1); assert.ok(s.gone); n = 0; while (s.gone && n++ < 60) go(1);
  assert.ok(n < 30 && Math.abs(s.x - j.x) < 40 && s.y === j.y, `${n}`);
});

test('his own fall does not end it: she is there again once he has landed', () => {
  const { j, s, go } = called(), pit = PITS[0]; Object.assign(j, { x: pit.x + pit.w / 2, y: groundAt(pit.x) + 90, vy: 400, grounded: false, airJumps: 0 });
  go(5); assert.ok(j.gone && j.buddy); go(200); assert.ok(!j.gone && j.grounded && !s.gone && Math.abs(s.x - j.x) < 60);
});

test('she can never finish or take a place, and stays beside him once he is home, in peace', () => {
  const { w, j, s, go } = called([60]); j.x = GOAL_X - 60; j.y = groundAt(j.x); s.x = GOAL_X + 20; s.y = groundAt(s.x); go(3); assert.ok(!s.finished && !s.place && !s.gone);
  go(60, { right: true }); assert.equal(j.place, 1); const left = j.buddy; assert.ok(left > 0);
  const o = w.fighters[1]; Object.assign(o, { x: GOAL_X - 40, y: groundAt(GOAL_X) }); let hits = 0;
  for (let i = 0; i < 900; i++) { go(1); hits += w.hits.length; } assert.ok(!s.gone && !hits && s.foe === -1 && j.buddy === left && Math.abs(s.x - j.x) < 40, `${s.gone} ${hits} ${s.x - j.x}`);
  o.x = GOAL_X; go(2); assert.equal(o.place, 2); assert.equal(s.place, 0);
});

test('falcons, JP and the group buy pass over her', () => {
  const w = createWorld(['Jonathan', 'JP', 'Jewca', 'Mass'], false, 5), s = w.fighters[4]; w.fighters.forEach((p, i) => Object.assign(p, { x: [760, 700, 800, 840][i], y: groundAt(700) }));
  w.fighters[0].buddy = 700; let caught = 0;
  for (let i = 0; i < 700; i++) { stepWorld(w, [0, 1, 2, 3].map((k) => ({ ...NO_INPUT, ult: k > 0 && i % 60 < 2 }))); if (w.fighters[1].grab.includes(4) || w.falcons.some((f) => f.to === 4) || s.spin) caught++; }
  assert.equal(caught, 0);
});

test('a device that knows only the snapshot works out the same moves for her', () => {
  const { w } = called([60, -80]); let copy: World = JSON.parse(JSON.stringify(w)); copy.brains = {};
  for (let i = 0; i < 900; i++) { const inputs = [0, 1, 2].map((k) => ({ ...NO_INPUT, right: (i + k * 17) % 90 < 60, jump: (i + k * 11) % 50 < 12, punch: (i + k * 7) % 33 < 3 })); stepWorld(w, inputs); stepWorld(copy, inputs); if (i % 2) copy = JSON.parse(JSON.stringify(copy)); }
  assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(w)));
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_INPUT, createPlayer, step, type Input, type Player } from '../src/game/physics.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
const start = (set: Partial<Player> = {}) => Object.assign(createPlayer('Kai'), { x: 120 }, set);
const go = (p: Player, n: number, o: Partial<Input> = {}) => { const { x } = p; for (let i = 0; i < n; i++) step(p, press(o)); return p.x - x; };
/** Dashes right and lets go. Returns how far that went, until standing still. */
const dash = (p: Player) => { const { x } = p; go(p, 1, { right: true, dash: true }); assert.ok(p.dash); go(p, 120); assert.equal(p.vx, 0); return p.x - x; };

test('letting go slides to a stop, slowing at an even rate', () => {
  const p = start(); go(p, 40, { right: true });
  const speeds = [p.vx]; const { x } = p; while (p.vx) { go(p, 1); speeds.push(p.vx); }
  assert.ok(p.x - x > 15 && p.x - x < 30, `${p.x - x}`); assert.ok(speeds.length > 14 && speeds.length < 26);
  for (let i = 2; i < speeds.length - 1; i++) assert.ok(Math.abs(speeds[i - 1] - speeds[i] - (speeds[0] - speeds[1])) < 0.001);
});

test('turning round is still quick', () => { const p = start(); go(p, 40, { right: true }); go(p, 18, { left: true }); assert.ok(p.vx < -130); });

test('a dash ends below running speed, with only a short slide left', () => {
  const p = start(); go(p, 1, { dash: true }); go(p, 9); assert.ok(!p.dash && p.vx > 60 && p.vx < 110, `${p.vx}`);
  const after = go(p, 120), run = start(); go(run, 40, { right: true }); const slide = go(run, 120); assert.ok(after > 4 && after < slide, `${after} ${slide}`);
  const held = start(); go(held, 40, { right: true, dash: true }); assert.ok(Math.abs(held.vx - 138) < 0.01, 'settles at running speed');
});

test('the faster someone is going, the further they dash, up to a limit', () => {
  const still = dash(start()), half = start({ vx: 90 }), full = start({ vx: 138 }), mad = start({ vx: 5000, x: 200 }), a = dash(half), b = dash(full);
  assert.ok(still < a && a < b, `${still} ${a} ${b}`);
  dash(mad); assert.equal(mad.rush, 220);
  const back = start({ vx: -138, x: 200 }); assert.ok(dash(back) <= still + 0.01, 'none for dashing back the other way');
});

test('jumping out of a dash does not carry its speed into the air', () => {
  const p = start(); go(p, 40, { right: true }); go(p, 4, { right: true, dash: true }); assert.ok(p.vx > 300);
  for (let i = 0; i < 20; i++) { go(p, 1, { right: true, jump: true }); assert.ok(p.vx < 139, `${p.vx}`); }
  assert.ok(!p.grounded);
});

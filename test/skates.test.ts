import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SURFACES, onIce } from '../src/game/ice.ts';
import { GOAL_X, PITS, PLATFORMS, groundAt, pitAt } from '../src/maps/level.ts';
import { NO_INPUT, type Input } from '../src/game/physics.ts';
import { breakable, REGROW } from '../src/game/platforms.ts';
import { Room } from '../server/room.ts';
import { unpackWorld, type Snapshot } from '../src/net/protocol.ts';
import { SKATES } from '../src/game/ultimates.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
const place = (w: World, i: number, x: number, y = groundAt(x)) => Object.assign(w.fighters[i], { x, y, vx: 0, vy: 0, grounded: true });
const run = (w: World, n: number, ...inputs: Partial<Input>[]) => { for (let i = 0; i < n; i++) stepWorld(w, inputs.map(press)); return w; };
/** Plax on skates at x, and Kai far behind. */
const skating = (x = 900) => { const w = createWorld(['Plax', 'Kai'], false); place(w, 0, x); place(w, 1, 60); w.fighters[0].skates = SKATES.time; return w; };

test('Plax puts skates on for 6 seconds, goes half as fast again, and the wait starts once they are off', () => {
  const w = createWorld(['Plax'], false), p = w.fighters[0]; run(w, 20, { ult: true }); assert.ok(p.skates > SKATES.time - 20);
  run(w, 40, { right: true }); assert.ok(Math.abs(p.vx - 138 * SKATES.pace) < 1, `${p.vx}`);
  run(w, SKATES.time - 70); assert.ok(p.skates && p.ultWait > 280); run(w, 60); assert.ok(!p.skates && p.ultWait > 220);
});

test('skates slide on much further than boots, but turn far better than boots on ice', () => {
  const slide = (skates: boolean) => { const w = skating(); if (!skates) w.fighters[0].skates = 0; run(w, 30, { right: true }); const { x } = w.fighters[0]; run(w, 90); return w.fighters[0].x - x; };
  assert.ok(slide(true) > slide(false) * 3 && slide(true) < 130, `${slide(true)} ${slide(false)}`);
  const w = skating(), [p, kai] = w.fighters; run(w, 60, { right: true }); place(w, 1, 1000); assert.ok(onIce(w, kai));
  p.vx = kai.vx = 138; p.x = 980; let a = 0, b = 0; for (let i = 0; i < 60; i++) { run(w, 1, { left: true }, { left: true }); if (p.vx > 0) a++; if (kai.vx > 0) b++; } assert.ok(a * 2 < b, `${a} ${b}`);
});

test('the road behind him is ice for everyone after him, who slide on it but are no faster', () => {
  const w = skating(), [p, kai] = w.fighters; run(w, 60, { right: true }); const end = p.x; assert.equal(w.ice.length, 1, 'one sheet, not one a step');
  p.skates = 0; run(w, 300); assert.equal(w.ice.length, 1);
  const slide = (x: number) => { place(w, 1, x); kai.vx = 138; run(w, 60); return kai.x - x; };
  assert.ok(end > 1060 && slide(920) > slide(700) * 2, `${end}`);
  place(w, 1, 900); let top = 0; for (let i = 0; i < 60; i++) { run(w, 1, {}, { right: true }); top = Math.max(top, kai.vx); } assert.ok(top <= 138.01);
  place(w, 0, 920); p.vx = 138; run(w, 60); assert.ok(p.x - 920 > 50, 'his own ice too, once the skates are off');
});

test('platforms freeze as well, and one that breaks grows back clean', () => {
  for (const kind of ['plank', 'crates', 'ledge', 'bridge', 'pillar', 'awning', 'roof'] as const) {
    const on = PLATFORMS.findIndex((f) => f.kind === kind && !f.part), f = PLATFORMS[on], w = skating(); place(w, 0, f.x + 8, f.y); run(w, 1);
    assert.ok(w.ice.some(([o]) => o === on), kind); place(w, 1, f.x + 8, f.y); assert.ok(onIce(w, w.fighters[1]), kind);
  }
  const on = PLATFORMS.findIndex(breakable), w = skating(), f = PLATFORMS[on]; place(w, 0, f.x + 8, f.y); run(w, 1); w.fighters[0].skates = 0; place(w, 0, 900);
  w.platforms.broken[on] = REGROW; run(w, REGROW + 2); assert.equal(w.platforms.broken[on], 0); assert.ok(!w.ice.some(([o]) => o === on));
});

test('ice only lies on things, never in the air or over a pit', () => {
  for (const s of SURFACES.slice(PLATFORMS.length)) for (const x of [s.x, s.x + s.w - 1]) assert.ok(!pitAt(x) && groundAt(x) === s.y);
  const w = skating(PITS[0].x - 60), p = w.fighters[0]; for (let i = 0; i < 40; i++) run(w, 1, { right: true, jump: i > 6 });
  assert.ok(p.x > PITS[0].x + PITS[0].w); for (const [on, from, to] of w.ice) assert.ok(from >= SURFACES[on].x && to <= SURFACES[on].x + SURFACES[on].w && from < to);
  p.x = GOAL_X + 2; run(w, 2); assert.equal(p.skates, 0);
});

test('going out takes the skates off, and everyone in a party is told about the ice', () => {
  const w = skating(PITS[0].x - 30); run(w, 60, { right: true }); assert.ok(w.fighters[0].gone || !w.fighters[0].skates);
  const room = new Room(), got: string[] = []; const m = room.join('a', true, (t: string) => { got.push(t); })!;
  room.receive(m, JSON.stringify({ t: 'pick', racer: 'Plax' })); room.receive(m, JSON.stringify({ t: 'ready' })); room.receive(m, JSON.stringify({ t: 'start' })); assert.ok(room.world);
  room.world!.ice = [[SURFACES.length - 1, 8000, 8050]]; room.tick(); room.tick();
  const s = got.map((t) => JSON.parse(t)).filter((o) => o.t === 'snap').at(-1) as Snapshot; assert.deepEqual(unpackWorld(s).ice, room.world!.ice);
});

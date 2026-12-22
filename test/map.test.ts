import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, buildingWidth } from '../src/buildings.ts';
import { GOAL_X, HOUSES, LEVEL_WIDTH, PITS, PLATFORMS, PROPS, floorAt, groundAt, pitAt } from '../src/level.ts';
import { BODY, NO_INPUT, createPlayer, step, type Input } from '../src/physics.ts';

const idle: Input = NO_INPUT;

/** Runs right and jumps only for a wall or a gap. */
function runToEnd() {
  const p = createPlayer();
  let hold = 0, falls = 0;
  for (let i = 0; i < 60 * 180 && !p.finished; i++) {
    const wall = groundAt(p.x + BODY.half + 10) < p.y - 1;
    const on = p.x + 2, gap = floorAt(on) === Infinity && !PLATFORMS.some((f) => f.y === p.y && on < f.x + f.w && on > f.x);
    if (hold > 0) hold--; else if ((wall || gap) && p.grounded) hold = 24;
    if (p.gone === 1) falls++;
    step(p, { ...idle, right: true, jump: hold > 0 });
  }
  return { ...p, falls };
}

test('the map can be finished with single jumps only', () => {
  const p = runToEnd();
  assert.ok(p.finished, `stopped at x=${p.x.toFixed(0)}`);
  assert.ok(Math.abs(p.x - GOAL_X) < 20);
  assert.equal(p.falls, 0);
});

test('the same inputs give the same run', () => assert.deepEqual(runToEnd(), runToEnd()));

test('walking back stops at the edge of the map', () => {
  const p = createPlayer();
  for (let i = 0; i < 600; i++) step(p, { ...idle, left: true });
  assert.equal(p.x, BODY.half);
});

test('platforms hold the player and let go when down is held', () => {
  const plank = PLATFORMS.find((f) => f.kind === 'plank')!;
  const p = createPlayer();
  Object.assign(p, { x: plank.x + plank.w / 2, y: plank.y - 20, grounded: false });
  for (let i = 0; i < 60; i++) step(p, idle);
  assert.equal(p.y, plank.y);
  for (let i = 0; i < 60; i++) step(p, { ...idle, down: i < 5 });
  assert.equal(p.y, groundAt(p.x));
});

test('every platform except the roofs can be reached with a double jump from something below it', () => {
  const reach = 98; // measured: 57 for a jump plus 46 for the air jump, less a margin
  for (const f of PLATFORMS.filter((f) => f.kind !== 'roof')) {
    const near = PLATFORMS.filter((o) => o !== f && o.y > f.y && o.x < f.x + f.w + 70 && o.x + o.w > f.x - 70);
    const steps = [groundAt(f.x), groundAt(f.x + f.w), groundAt(f.x - 30), groundAt(f.x + f.w + 30), ...near.map((o) => o.y)];
    assert.ok(steps.some((y) => y > f.y && y - f.y <= reach), `${f.kind} at x=${f.x}`);
  }
});

test('houses stand on level ground inside the map', () => {
  for (const h of HOUSES) {
    const w = buildingWidth(BUILDINGS[h.kind]);
    assert.ok(h.x >= 0 && h.x + w <= LEVEL_WIDTH);
    assert.equal(groundAt(h.x), groundAt(h.x + w), `${h.kind} at x=${h.x}`);
  }
});

test('pits are clear of houses, props and legs, and never at the start or the lodge', () => {
  for (const h of PITS) {
    for (const b of HOUSES) assert.ok(b.x + buildingWidth(BUILDINGS[b.kind]) <= h.x || b.x >= h.x + h.w, `${b.kind} at ${b.x}`);
    for (const [kind, x] of PROPS) assert.ok(x < h.x - 8 || x > h.x + h.w + 8, `${kind} at ${x}`);
    for (const f of PLATFORMS) if (f.kind === 'plank' || f.kind === 'crates') assert.ok(f.x + f.w <= h.x || f.x >= h.x + h.w, `${f.kind} at ${f.x}`);
    assert.ok(!pitAt(GOAL_X) && h.x > 600);
  }
});

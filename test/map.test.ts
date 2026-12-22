import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, buildingWidth } from '../src/buildings.ts';
import { GOAL_X, HOUSES, LEVEL_WIDTH, PITS, PLATFORMS, PROPS, floorAt, groundAt, pitAt, zoneIndexAt, ZONES } from '../src/level.ts';
import { BODY, NO_INPUT, createPlayer, step, type Input, type Player } from '../src/physics.ts';

const idle: Input = NO_INPUT;

/** On p's own platform or the ground, is there nothing to stand on just ahead? */
const gap = (p: Player) => { const on = p.x + 2; return floorAt(on) !== p.y && !PLATFORMS.some((f) => f.y === p.y && on < f.x + f.w && on > f.x); };
const wall = (p: Player) => groundAt(p.x + BODY.half + 10) < p.y - 1;

/** Runs right until a wall or a gap, then tries single jumps of different lengths until some way on from there works. */
function runToEnd() {
  const dead = new Set<string>();
  let best = 0;
  const from = (start: Player): Player | null => {
    const p = structuredClone(start);
    for (let i = 0; i < 6000 && !p.finished && !(p.grounded && (gap(p) || wall(p))); i++) { step(p, { ...idle, right: true }); if (p.gone) return null; }
    best = Math.max(best, p.x);
    if (p.finished) return p;
    const key = `${Math.round(p.x)} ${p.y}`;
    if (dead.has(key)) return null;
    dead.add(key);
    for (const hold of [24, 14, 8, 3]) for (const steer of [99, 34, 28, 22, 16]) {
      const q = structuredClone(p);
      for (let i = 0; i < 90 && !q.gone && !(i > 3 && q.grounded); i++) step(q, { ...idle, jump: i < hold, right: i < steer });
      if (q.gone || !q.grounded || q.x < p.x + 3) continue;
      const end = from(q);
      if (end) return end;
    }
    return null;
  };
  const end = from(createPlayer());
  assert.ok(end, `no way past x=${best.toFixed(0)} with single jumps`);
  return end;
}

test('the map can be finished with single jumps only', () => {
  const p = runToEnd();
  assert.ok(Math.abs(p.x - GOAL_X) < 20);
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

test('wide chasms have a lower and an upper way across, and stone pillars stand only in pits', () => {
  const wide = PITS.filter((h) => h.w > 100);
  assert.ok(wide.length >= 5);
  for (const h of wide) {
    const over = PLATFORMS.filter((f) => f.kind !== 'roof' && f.x + f.w > h.x && f.x < h.x + h.w), up = over.map((f) => groundAt(h.x - 1) - f.y);
    assert.ok(over.length >= 4 && up.some((u) => u < 50) && up.some((u) => u > 60), `pit at ${h.x}`);
  }
  for (const f of PLATFORMS) if (f.kind === 'pillar') assert.ok(pitAt(f.x) && pitAt(f.x + f.w), `pillar at ${f.x}`);
});

test('Beaverton has its sign at the way in, and two villagers in the snow', () => {
  const here = PROPS.filter(([, x]) => ZONES[zoneIndexAt(x)].id === 'beaverton').map(([k]) => k);
  assert.equal(here[0], 'beaverton');
  assert.ok(here.includes('squatRed') && here.includes('squatBlue'));
});

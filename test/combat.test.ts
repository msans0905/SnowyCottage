import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EFFECTS } from '../src/game/combat.ts';
import { DUMMY_AREA } from '../src/game/dummy.ts';
import { DASH, CHARGE, NO_INPUT, PUNCH, SMASH, createPlayer, fistPower, step, type Input, type Player } from '../src/game/physics.ts';
import { createWorld, stepWorld } from '../src/game/world.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
/** Two racers on open ground, the second `gap` px to the right. */
function pair(gap: number) {
  const w = createWorld(['Mass', 'Seb'], false);
  w.fighters[1].x = w.fighters[0].x + gap;
  return w;
}
function run(p: Player, frames: number, input: (i: number) => Partial<Input>) {
  for (let i = 0; i < frames; i++) step(p, press(input(i)));
  return p;
}

test('a punch hits once, in front only, then stuns, slows and pushes', () => {
  const w = pair(18), [a, b] = w.fighters;
  let hits = 0;
  for (let i = 0; i < 18; i++) { stepWorld(w, [press({ punch: i < 2 })]); hits += w.hits.length; if (w.hits.length) { assert.equal(b.stun, EFFECTS.punch[0].stun); assert.equal(i, PUNCH.hit); } }
  assert.equal(hits, 1);
  assert.ok(b.x > a.x + 18 && b.slow > 0 && a.stun === 0);

  const behind = pair(-18);
  for (let i = 0; i < 18; i++) { stepWorld(behind, [press({ punch: i < 2 })]); assert.equal(behind.hits.length, 0); }
});

test('holding punch throws nothing until it is let go, then throws once', () => {
  const w = pair(60);
  let swings = 0;
  for (let i = 0; i < 140; i++) {
    const before = w.fighters[0].action;
    stepWorld(w, [press({ punch: i < 100 })]);
    if (w.fighters[0].action === 'punch' && before !== 'punch') { swings++; assert.equal(i, 100); }
    assert.equal(w.hits.length, 0);
  }
  assert.equal(swings, 1);
});

test('a stunned racer cannot act, and a slowed one runs slower', () => {
  const p = createPlayer(); p.stun = 10;
  run(p, 9, () => ({ right: true, jump: true, punch: true }));
  assert.ok(p.grounded && p.action === 'none' && p.vx === 0);
  const fast = run(createPlayer(), 40, () => ({ right: true })), slow = createPlayer(); slow.slow = 100;
  run(slow, 40, () => ({ right: true }));
  assert.ok(slow.x - 205 < (fast.x - 205) * 0.65);
});

test('two punches at once both land', () => {
  const w = pair(18); w.fighters[1].facing = -1;
  for (let i = 0; i < 6; i++) stepWorld(w, [press({ punch: i < 2 }), press({ punch: i < 2 })]);
  assert.ok(w.fighters.every((f) => f.stun > 0));
});

test('nobody can be hit again while recovering', () => {
  const w = pair(18), b = w.fighters[1];
  let hits = 0;
  for (let i = 0; i < 36; i++) { w.fighters[0].x = b.x - 14; stepWorld(w, [press({ punch: i % 2 === 0 })]); hits += w.hits.length; }
  assert.equal(hits, 1);
});

test('a smash drops straight down, ignores left and right, and its shockwave hits both sides', () => {
  const w = createWorld(['Mass', 'Seb', 'Kai'], false), [a, b, c] = w.fighters;
  a.y -= 70; a.grounded = false; a.vx = 138; b.x = a.x + 28; c.x = a.x - 28;
  const x = a.x;
  const hit = new Set<number>();
  for (let i = 0; i < 60 && !(a.action === 'land' && a.actionFrame === SMASH.total - 1); i++) {
    stepWorld(w, [press({ down: true, right: true })]);
    for (const h of w.hits) hit.add(h.to);
    assert.equal(a.x, x);
  }
  assert.equal(a.action, 'land');
  assert.deepEqual([...hit].sort(), [1, 2]);
});

test('down on the ground is not a smash', () => {
  const p = run(createPlayer(), 5, () => ({ down: true }));
  assert.equal(p.action, 'none');
});

test('the dash button dashes the way they steer or face, on the ground and once in the air, and not again too soon', () => {
  const p = run(createPlayer(), 2, () => ({ dash: true })); assert.ok(p.dash && p.vx > 300);
  const back = run(createPlayer(), 2, () => ({ dash: true, left: true })); assert.ok(back.dash && back.vx < -300);
  const facing = run(createPlayer(), 12, (i) => ({ left: i < 2, dash: i > 9 })); assert.ok(facing.vx < -300);
  const air = createPlayer(); air.y -= 150; air.grounded = false; let n = 0;
  for (let i = 0; i < 30; i++) { const was = air.dash; step(air, press({ dash: i % 2 === 0 })); air.dashWait = 0; if (air.dash > was) n++; } assert.equal(n, 1);
  let again = 0; const q = createPlayer(); for (let i = 0; i < DASH.wait * 3 - 1; i++) { const was = q.dash; step(q, press({ dash: i % 2 === 0 })); if (q.dash > was) again++; } assert.equal(again, 3);
  const taps = run(createPlayer(), 12, (i) => ({ right: i < 2 || i > 5 })); assert.equal(taps.dashWait, 0, 'double taps do nothing');
});

test('the dummy wanders, stays near the start and replays the same', () => {
  const go = () => { const w = createWorld(['Mass']); const xs: number[] = []; for (let i = 0; i < 60 * 120; i++) { stepWorld(w, []); xs.push(w.fighters[1].x); } return xs; };
  const xs = go();
  assert.ok(Math.min(...xs) > DUMMY_AREA.from - 15 && Math.max(...xs) < DUMMY_AREA.to + 15);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 100);
  assert.deepEqual(go(), xs);
});

test('each stage of charge stuns for longer and knocks further', () => {
  const results = [2, CHARGE.red + 1, CHARGE.purple + 1].map((hold, power) => {
    const w = pair(18), b = w.fighters[1], from = b.x;
    let stun = 0;
    for (let i = 0; i < hold + 90; i++) {
      stepWorld(w, [press({ punch: i < hold })]);
      if (i === hold - 1) assert.equal(fistPower(w.fighters[0]), power);
      if (w.hits.length) { stun = b.stun; assert.equal(w.hits[0].power, power); }
    }
    return { stun, far: b.x - from };
  });
  assert.ok(results[0].stun > 0 && results[0].stun < results[1].stun && results[1].stun < results[2].stun);
  assert.ok(results[0].far > 0 && results[0].far * 1.5 < results[1].far && results[1].far * 1.5 < results[2].far);
});

test('charging slows the racer more and more', () => {
  const p = run(createPlayer(), 20, () => ({ right: true }));
  let last = p.vx;
  for (let i = 0; i < CHARGE.purple; i++) { step(p, press({ right: true, punch: true })); assert.ok(p.vx <= last); last = p.vx; }
  assert.ok(Math.abs(last - 138 * CHARGE.speed) < 3);
});

test('a charged punch follows a last-second turn, even with both directions held', () => {
  for (const both of [false, true]) {
    const w = pair(-14), a = w.fighters[0];
    for (let i = 0; i < 90; i++) {
      const turned = i >= 80;
      w.fighters[1].x = a.x - 14;
      stepWorld(w, [press({ right: !turned || both, left: turned, punch: i < 80 })]);
      if (w.hits.length) { assert.equal(a.facing, -1); assert.equal(w.hits[0].power, 2); break; }
      assert.ok(i < 89, 'never hit');
    }
  }
});

test('spammed punches follow a change of direction', () => {
  const p = createPlayer();
  for (let i = 0; i < 120; i++) {
    const right = i % 40 < 20;
    step(p, press({ right, left: !right, punch: i % 6 < 3 }));
    if (p.action === 'punch' && p.actionFrame === PUNCH.hit) assert.equal(p.facing, right ? 1 : -1);
  }
});

test('being hit loses the charge', () => {
  const w = pair(18);
  for (let i = 0; i < 50; i++) stepWorld(w, [press({ punch: i > 40 && i < 43 }), press({ punch: true })]);
  assert.equal(w.fighters[1].action, 'none');
});

test('two dummies wander on their own, one ahead of the other to begin with', () => {
  const w = createWorld(['Kai']), [, a, b] = w.fighters; assert.equal(w.fighters.length, 3); assert.ok(b.x - a.x > 50); let apart = 0;
  for (let i = 0; i < 1200; i++) { stepWorld(w, []); if (a.facing !== b.facing) apart++; for (const d of [a, b]) assert.ok(d.x > DUMMY_AREA.from - 30 && d.x < DUMMY_AREA.to + 30); }
  assert.ok(apart > 200);
});

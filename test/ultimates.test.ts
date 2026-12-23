import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROSTER, type CharacterName } from '../src/game/characters.ts';
import { applyHit, hurtBox } from '../src/game/combat.ts';
import { GOAL_X, PLATFORMS, floorAt, groundAt } from '../src/maps/level.ts';
import { NO_INPUT, type Input } from '../src/game/physics.ts';
import { SLING, ULT_FRAMES, PHONE, BLEED, BUY, CONFUSED, DEBT, FALCONS, HAT, HOOPS, PEN, REEL, RHINO, SHIELD, SPIN, ULTS, falconLimit, reelAt, symbolFrom } from '../src/game/ultimates.ts';
import { chance } from '../src/game/chance.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
/** The first racer, then others at these distances in front, all on the first flat street. */
function setup(name: CharacterName, ...gaps: number[]) {
  const w = createWorld([name, ...gaps.map(() => 'Mass' as const)], false);
  w.fighters[0].x = 120;
  gaps.forEach((g, i) => { w.fighters[i + 1].x = 120 + g; });
  return w;
}
function run(w: World, n: number, input: (i: number) => Partial<Input>[] = () => []) {
  for (let i = 0; i < n; i++) stepWorld(w, input(i).map(press));
  return w;
}
const ult = (w: World, n = 40) => run(w, n, (i) => [{ ult: i < 2 }]);

test('ultimates wait 5 seconds, and characters without one do nothing', () => {
  for (const name of ROSTER) {
    const w = ult(setup(name), 1), p = w.fighters[0];
    assert.equal(p.action, ULTS[name] ? 'ult' : 'none');
    if (!ULTS[name] || ['Deez', 'Gio', 'Jewca', 'Jonathan', 'JP', 'Kai', 'Plax', 'Seb'].includes(name)) continue;   // theirs last longer, or need someone there, see below
    assert.equal(p.ultWait, 300);
    run(w, 250, (i) => [{ ult: i % 4 < 2 }]); assert.equal(p.ults, 1);
    run(w, 60, (i) => [{ ult: i % 4 < 2 }]); assert.equal(p.ults, 2);
  }
});

test('scissors only reach in front, cut the hair for good and start the bleeding', () => {
  const w = ult(setup('Aidan', 30, -25)), [, front, behind] = w.fighters;
  assert.ok(front.bald && front.bleed > 0);
  assert.ok(!behind.bald && !behind.bleed);
  run(w, 200);
  assert.ok(front.bald && !front.bleed);
});

test('bleeding slows more and more, then puts you out after ten seconds', () => {
  const w = setup('Aidan', 30), p = w.fighters[1];
  p.bleed = BLEED.time; p.bald = true;
  let frames = 0, early = 0, late = 0;
  while (!p.gone && frames < 700) {
    stepWorld(w, [NO_INPUT, press({ right: frames % 60 < 30, left: frames % 60 >= 30 })]); frames++;
    if (frames < 60) early = Math.max(early, Math.abs(p.vx));
    if (frames > 560 && frames < 599) late = Math.max(late, Math.abs(p.vx));
  }
  assert.equal(frames, 600);
  assert.ok(early > 120 && late < 12, `${early} then ${late}`);
  run(w, 200);
  assert.ok(p.grounded && !p.gone && !p.bleed && p.bald);
});

test('a full second of standing still heals, less does not, and hopping does not count', () => {
  for (const [still, healed] of [[BLEED.heal - 1, false], [BLEED.heal, true]] as const) {
    const w = setup('Aidan', 30), p = w.fighters[1];
    p.bleed = BLEED.time;
    run(w, still); assert.equal(p.bleed === 0, healed);
    run(w, 2, () => [{}, { right: true }]);
    if (!healed) assert.equal(p.still, 0);
  }
  const w = setup('Aidan', 30); w.fighters[1].bleed = BLEED.time;
  run(w, 300, (i) => [{}, { jump: i % 50 < 10 }]);
  assert.ok(w.fighters[1].bleed > 0);
});

test('falling in a pit does not cure bleeding', () => {
  const w = setup('Aidan', 30), p = w.fighters[1];
  Object.assign(p, { bleed: 400, x: 1440, y: groundAt(1440) + 60, grounded: false });
  run(w, 30); assert.ok(p.gone && p.bleed > 300);
});

test('Huh goes through everyone and swaps their controls for 5 seconds', () => {
  const w = setup('Brad', 50, 90, 130);
  let hits = 0;
  for (let i = 0; i < 60; i++) { stepWorld(w, [press({ ult: i < 2 })]); hits += w.hits.length; }
  assert.equal(hits, 3);
  const p = w.fighters[1];
  assert.ok(p.confused > 0 && p.confused < CONFUSED && !p.stun);
  const x = p.x;
  run(w, 10, () => [{}, { right: true }]); assert.ok(p.x < x);
  run(w, 1, () => [{}, { down: true }]); assert.ok(!p.grounded && p.vy < 0);
  run(w, CONFUSED);
  assert.equal(p.confused, 0);
  const y = p.x;
  run(w, 10, () => [{}, { right: true }]); assert.ok(p.x > y);
});

test('confusion starting mid-run does not count as a fresh press', () => {
  const w = setup('Brad', 60), p = w.fighters[1];
  run(w, 10, () => [{}, { jump: true, right: true }]);
  p.confused = CONFUSED;
  run(w, 1, () => [{}, { jump: true, right: true }]);
  assert.equal(p.action, 'none');
});

test('Huh flies level until a wall or something breakable', () => {
  const far = (x: number, facing: 1 | -1) => {
    const w = setup('Brad'), p = w.fighters[0];
    Object.assign(p, { x, y: groundAt(x), facing });
    ult(w, 12);
    const y = w.projectiles[0].y; let at = 0;
    for (let i = 0; i < 2000 && w.projectiles.length; i++) { at = w.projectiles[0].x; assert.equal(w.projectiles[0].y, y); stepWorld(w, []); }
    assert.equal(w.projectiles.length, 0);
    return at;
  };
  const ledge = PLATFORMS.find((f) => f.kind === 'ledge' && floorAt(f.x + f.w / 2) < Infinity)!;
  assert.ok(Math.abs(far(5540, 1) - ledge.x) < 40);           // the first ice pillar
  assert.ok(far(500, 1) > 1000);                              // over one low step, then a wall
  assert.ok(far(2800, -1) < 2600);
});

test('the hat goes out half a screen, comes back to a moving Dan, and stuns for 1.5 seconds', () => {
  const w = setup('Dan', 100), [dan, p] = w.fighters;
  let far = 0, most = 0, back = 0;
  for (let i = 0; i < 240; i++) {
    stepWorld(w, [press({ ult: i < 2, left: i > 40 && i < 70 })]);
    if (w.projectiles[0]) { far = Math.max(far, w.projectiles[0].x - 120); assert.ok(dan.hatless); }
    most = Math.max(most, p.stun);
    if (!back && i > 10 && !w.projectiles.length) back = i;
  }
  assert.ok(far > HAT.range - 20 && far < HAT.range + 20, `${far}`);
  assert.equal(most, 90);
  assert.ok(back && back < 200 && !dan.hatless);
});

test('the third racer hit breaks the hat, and it returns with the cooldown', () => {
  const w = setup('Dan', 40, 80, 120, 160), dan = w.fighters[0];
  let hits = 0;
  for (let i = 0; i < 100; i++) { stepWorld(w, [press({ ult: i < 2 })]); hits += w.hits.length; }
  assert.equal(hits, 3);
  assert.ok(!w.projectiles.length && dan.hatless && !w.fighters[4].stun);
  run(w, 199); assert.ok(dan.hatless);
  run(w, 2); assert.ok(!dan.hatless);
});

// ---- Deez ----

test('the rhino lasts 5 seconds, then waits 5 more', () => {
  const w = setup('Deez'), p = w.fighters[0];
  let frames = 0, fast = 0;
  for (let i = 0; i < 400; i++) { stepWorld(w, [press({ ult: i < 2, right: i > 30 && i < 200, punch: i % 9 < 2 && i > 30 && i < 250 })]); if (p.rhino) { frames++; assert.notEqual(p.action, 'charge'); } fast = Math.max(fast, p.vx); }
  assert.equal(frames, RHINO.time);
  assert.ok(fast > 138 * 1.3 && fast < 138 * 1.4);
  assert.ok(p.ultWait > 200);
  run(w, 300); assert.equal(p.ultWait, 0);
});

test('a rhino runs through everyone, stuns them and throws them behind it, and cannot be hit', () => {
  const w = setup('Deez', 90, 130, 170), [deez, ...rest] = w.fighters, hit = new Set<number>();
  for (let i = 0; i < 110; i++) {
    stepWorld(w, [press({ ult: i < 2, right: i > 25 }), press({ punch: i % 20 < 2, left: true })]);
    for (const h of w.hits) { assert.equal(h.kind, 'rhino'); hit.add(h.to); assert.ok(w.fighters[h.to].stun === 60 && w.fighters[h.to].vx < 0); }
  }
  assert.equal(hit.size, 3);
  assert.ok(rest.every((p) => p.x < deez.x) && !deez.stun);
});

// ---- Mass ----

test('one to five falcons, never more than 60% of the players', () => {
  assert.deepEqual([2, 3, 5, 7, 9, 11].map(falconLimit), [1, 1, 3, 4, 5, 5]);
  for (const [players, most] of [[2, 1], [5, 3], [11, 5]]) {
    const seen = Array(most + 1).fill(0);
    for (let seed = 0; seed < 600; seed++) {
      const w = createWorld(['Mass', ...Array(players - 1).fill('Seb')], false, seed);
      run(w, 20, (i) => [{ ult: i < 2 }]);
      seen[w.falcons.length]++;
    }
    assert.equal(seen[0], 0);
    for (const n of seen.slice(1)) assert.ok(Math.abs(n / 600 - 1 / most) < 0.07, `${players} players: ${seen}`);
  }
});

test('each falcon hovers for a second, then takes a different racer, and about 1 in 40 takes Mass', () => {
  assert.equal(FALCONS.dives - FALCONS.arrives, 60);
  let birds = 0, self = 0;
  const who = Array(11).fill(0);
  for (let seed = 0; seed < 900; seed++) {
    const w = createWorld(['Mass', ...Array(10).fill('Seb')], false, seed);
    run(w, 15 + FALCONS.dives - 2, (i) => [{ ult: i < 2 }]);
    const n = w.falcons.length;
    assert.ok(w.falcons.every((f) => f.to === -1) && w.fighters.every((p) => !p.gone));
    const caught = [];
    for (let i = 0; i < 60; i++) { stepWorld(w, []); caught.push(...w.hits.filter((h) => h.kind === 'falcon').map((h) => h.to)); }
    assert.equal(caught.length, n); assert.equal(new Set(caught).size, n);
    birds += n;
    for (const c of caught) { who[c]++; if (c === 0) self++; }
  }
  assert.ok(self / birds > 0.013 && self / birds < 0.04, `${self} of ${birds}`);
  for (const n of who.slice(1)) assert.ok(Math.abs(n / birds - 0.0975) < 0.025, `${who}`);
});

test('a falcon costs one respawn, and flies off when everyone else is home', () => {
  const w = setup('Mass', 60), p = w.fighters[1];
  for (let i = 0; i < 200 && !p.gone && !w.fighters[0].gone; i++) stepWorld(w, [press({ ult: i < 2 })]);
  const caught = w.fighters.find((f) => f.gone)!;
  assert.equal(caught.gone, 60);
  run(w, 130); assert.ok(caught.grounded && !caught.gone);
  const alone = setup('Mass', 60); alone.fighters[1].finished = true; alone.seed = 3;
  run(alone, 300, (i) => [{ ult: i < 2 }]);
  assert.ok(!alone.falcons.length);
});

// ---- Jewca ----

test('the rare symbol comes up 7.5% of the time and the other four evenly', () => {
  const seen = Array(6).fill(0), n = 40000;
  for (let i = 0; i < n; i++) seen[symbolFrom(chance(i, 30, i % 11, i % 7))]++;
  assert.equal(seen[0], 0);
  assert.ok(Math.abs(seen[5] / n - 0.075) < 0.006, `${seen}`);
  for (const k of seen.slice(1, 5)) assert.ok(Math.abs(k / n - 0.23125) < 0.01, `${seen}`);
  for (let s = 1; s <= 5; s++) assert.equal(reelAt(85, 85, s) % 5, s - 1);
});

test('Jewca stands still only for the lever, then can move while the reel turns', () => {
  const w = setup('Jewca'), p = w.fighters[0];
  run(w, 30, (i) => [{ ult: i < 2, right: true, jump: i % 9 < 3 }]);
  assert.ok(p.x === 120 && p.grounded && p.reel > 100);
  run(w, 30, () => [{ right: true }]);
  assert.ok(p.x > 150 && p.reel && !p.buys);
  run(w, REEL.stop - 59, () => [{ left: true }]);
  assert.equal(p.buys, p.rolled);
  run(w, REEL.time); assert.equal(p.reel, 0);
});

test('Jewca draws in as many as were rolled', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const w = setup('Jewca', 40, 55, 70, 85, 100, 115), jewca = w.fighters[0];
    w.seed = seed;
    let joined = 0;
    for (let i = 0; i < 190; i++) { stepWorld(w, [press({ ult: i < 2, right: i > 100 })]); joined += w.hits.filter((h) => h.kind === 'group').length; }
    assert.equal(joined, jewca.rolled, `seed ${seed}`);
    assert.ok(!jewca.buys && jewca.ultWait > 0);
  }
});

test('being drawn in freezes them for the lever, lets them move while it turns, then slows them', () => {
  for (let s = 2; s <= 4; s++) assert.ok(DEBT[s].share < DEBT[s - 1].share && DEBT[s].time > DEBT[s - 1].time);
  const w = setup('Jewca', 40), p = w.fighters[1];
  run(w, 100, (i) => [{ ult: i < 2 }]);
  let i = 0;
  while (!p.spin && i++ < 60) stepWorld(w, [press({ right: true })]);
  const { x } = p, right = () => [{}, { right: true }];
  run(w, SPIN.pull, () => [{}, { right: true, jump: true }]); assert.equal(p.x, x);
  run(w, 40, right); assert.ok(p.x > x + 40 && Math.abs(p.vx - 138) < 1 && p.spin && !p.debt);
  run(w, SPIN.stop - SPIN.pull - 40, right);
  const { share, time } = DEBT[p.owed];
  assert.equal(p.debt, time - 1);   // it has already begun to run
  run(w, 60, right); assert.ok(Math.abs(p.vx - 138 * share) < 1 && !p.spin, `${p.vx} for ${p.owed}`);
  run(w, time); assert.equal(p.debt, 0);
});

test('a group buy nobody joins runs out after 10 seconds, and only a punch at the lever stops it', () => {
  const w = setup('Jewca');
  run(w, 145, (i) => [{ ult: i < 2 }]); assert.ok(w.fighters[0].buys > 0);
  run(w, BUY.time); assert.equal(w.fighters[0].buys, 0);
  const hit = setup('Jewca', -18); hit.fighters[1].facing = 1;
  run(hit, 100, (i) => [{ ult: i < 2 }, { punch: i > 8 && i < 11 }]);
  assert.ok(!hit.fighters[0].buys && !hit.fighters[0].reel && hit.fighters[0].ultWait < 300);
  const late = setup('Jewca', -18); late.fighters[1].facing = 1; late.fighters[1].x = 102;
  run(late, 96, (i) => [{ ult: i < 2 }, { punch: i > 40 && i < 43 }]);
  assert.ok(late.fighters[0].slow > 0 && late.fighters[0].buys > 0);
});

/** A world whose first group buy lands on this symbol. */
function rolling(symbol: number, ...gaps: number[]) {
  for (let seed = 1; ; seed++) { const w = setup('Jewca', ...gaps); w.seed = seed; run(w, 100, (i) => [{ ult: i < 2 }]); if (w.fighters[0].rolled === symbol) return w; }
}

test('only the max win gives Jewca 3 seconds in which nothing can hurt him', () => {
  assert.equal(SHIELD, 180);
  assert.equal(rolling(4).fighters[0].shield, 0);
  const w = rolling(5, 300), p = w.fighters[0];
  assert.ok(p.buys === 5 && p.shield > 170);
  w.fighters[1].x = p.x - 18; p.bought = [1];
  w.falcons = [{ id: 1, by: 1, slot: 0, of: 1, to: 0, age: FALCONS.strikes - 3, x: 0, y: 0 }];
  let shielded = 0;
  for (let i = 0; i < 170; i++) { stepWorld(w, [NO_INPUT, press({ punch: i % 20 < 2 })]); if (p.shield) { shielded++; assert.ok(!p.stun && !p.gone); } }
  assert.ok(shielded > 160);
  for (let i = 0; i < 60; i++) stepWorld(w, [NO_INPUT, press({ punch: i % 20 < 2 })]);
  assert.ok(p.slow > 0);
});

test('the min win slows like a 4 and then puts them out, unless they get home first', () => {
  assert.deepEqual(DEBT[5], DEBT[4]);
  for (const owed of [4, 5]) for (const home of [false, true]) {
    const w = setup('Jewca', 60), p = w.fighters[1];
    Object.assign(p, { spin: SPIN.time, owed });
    run(w, SPIN.stop); assert.equal(p.debt, DEBT[owed].time - 1);
    if (home) p.finished = true;
    run(w, DEBT[owed].time - 2); assert.ok(!p.gone);
    run(w, 1); assert.equal(p.gone > 0, owed === 5 && !home, `${owed} ${home}`);
    run(w, 150); assert.ok(!p.gone && p.grounded);
  }
});

// ---- Seb ----

/** Seb, already changed, with others at these distances. */
function star(...gaps: number[]) { const w = setup('Seb', ...gaps); run(w, 30, (i) => [{ ult: i < 2 }]); assert.ok(w.fighters[0].hoops); return w; }

test('the star lasts 8 seconds, and jumps and dashes further', () => {
  const lasts = setup('Seb'); let n = 0;
  for (let i = 0; i < 560; i++) { stepWorld(lasts, [press({ ult: i < 2 })]); if (lasts.fighters[0].hoops) n++; }
  assert.equal(n, HOOPS.time); assert.ok(lasts.fighters[0].ultWait > 200);
  const height = (w: World) => { const p = w.fighters[0], y = p.y; let top = y; for (let i = 0; i < 80; i++) { stepWorld(w, [press({ jump: i < 24 || (i > 25 && i < 60) })]); top = Math.min(top, p.y); } return y - top; };
  assert.ok(height(star()) > height(setup('Seb')) * 1.3);
  const dash = (w: World) => { const p = w.fighters[0], { x } = p; for (let i = 0; i < 90; i++) stepWorld(w, [press({ dash: i < 2 })]); return p.x - x; };
  assert.ok(dash(star()) > dash(setup('Seb')) * 1.35);
});

test('his punches count one stage up', () => {
  for (const [hold, power, stun] of [[2, 1, 30], [35, 2, 50]]) {
    const w = star(20); let hit = null;
    for (let i = 0; i < hold + 12; i++) { stepWorld(w, [press({ punch: i < hold })]); if (w.hits[0]) { hit = w.hits[0]; assert.equal(w.fighters[1].stun, stun); } }
    assert.ok(hit && hit.kind === 'punch' && hit.power === power);
  }
});

test('his purple punch is a slam dunk that puts out whoever it lands on', () => {
  const w = star(70, 200), [seb, near, far] = w.fighters, kinds = new Set<string>();
  let top = 0; const { x, y } = seb;
  for (let i = 0; i < 130; i++) { stepWorld(w, [press({ punch: i < 80 })]); top = Math.max(top, y - seb.y); for (const h of w.hits) kinds.add(h.kind); }
  assert.deepEqual([...kinds], ['dunk']);
  assert.ok(near.gone && !far.gone && !seb.gone);
  assert.ok(top > 30 && seb.x > x + 50 && seb.grounded && seb.action === 'none');
  run(w, 130); assert.ok(near.grounded && !near.gone);
  // without the ultimate it is still only a punch
  const plain = setup('Seb', 20); run(plain, 100, (i) => [{ punch: i < 80 }]);
  assert.ok(!plain.fighters[1].gone);
});

test('time running out mid-dunk does not spoil it', () => {
  const w = star(70), p = w.fighters[0];
  run(w, 81, (i) => [{ punch: i < 80 }]); assert.equal(p.action, 'dunk');
  p.hoops = 3; run(w, 15); assert.equal(p.hoops, 1);
  run(w, 40); assert.ok(w.fighters[1].gone && !p.hoops);
});

test('the star is a bigger target with a longer reach, and only while it lasts', () => {
  const w = star(32), [seb, other] = w.fighters, box = hurtBox(seb);
  assert.deepEqual([box.w, box.h], [18, 42]);
  assert.ok(box.h > hurtBox(other).h * 1.5);
  const lands = (w: World) => { let n = 0; for (let i = 0; i < 20; i++) { stepWorld(w, [press({ punch: i < 2 })]); n += w.hits.length; } return n; };
  assert.equal(lands(w), 1); assert.equal(lands(setup('Seb', 32)), 0);
  seb.hoops = 0; assert.equal(hurtBox(seb).h, hurtBox(other).h);
});

test('charging a punch does not slow the star, but still slows everyone else', () => {
  const runs = (w: World, punch: boolean) => { const p = w.fighters[0], { x } = p; for (let i = 0; i < 70; i++) stepWorld(w, [press({ right: true, punch })]); assert.equal(p.action, punch ? 'charge' : 'none'); return p.x - x; };
  assert.equal(runs(star(), true), runs(star(), false));
  assert.ok(runs(setup('Seb'), true) < runs(setup('Seb'), false) * 0.9);
});

// ---- Gio ----

test('the pen makes Gio faster for 6 seconds', () => {
  const gone = (use: boolean) => { const w = setup('Gio'), p = w.fighters[0]; run(w, 30, (i) => [{ ult: use && i < 2 }]); const { x } = p; run(w, 90, () => [{ right: true }]); return p.x - x; };
  assert.ok(gone(true) > gone(false) * 1.25);
  const w = setup('Gio'); let n = 0;
  for (let i = 0; i < 420; i++) { stepWorld(w, [press({ ult: i < 2 })]); if (w.fighters[0].pen) n++; }
  assert.equal(n, PEN.time); assert.ok(w.fighters[0].ultWait > 200);
});

test('whoever he passes puffs for 3 seconds, is slowed for 5 and sees a blur for 10', () => {
  const w = setup('Gio', 60, 400), [gio, near, far] = w.fighters, n = { puff: 0, mellow: 0, haze: 0 };
  let hits = 0, slow = 0, after = 0;
  for (let i = 0; i < 760; i++) {
    stepWorld(w, [press({ ult: i < 2, right: i > 24 && i < 80 }), press({ right: i > 100 && i % 240 < 120, left: i > 100 && i % 240 >= 120, punch: i % 9 < 2 && near.puff > 0 })]);
    hits += w.hits.filter((h) => h.kind === 'pen').length;
    for (const k of ['puff', 'mellow', 'haze'] as const) if (near[k]) n[k]++;
    if (near.puff) assert.equal(near.action, 'none');
    if (near.mellow && near.mellow < 280) slow = Math.max(slow, Math.abs(near.vx));
    if (!near.mellow && near.haze) after = Math.max(after, Math.abs(near.vx));
  }
  assert.deepEqual([n.puff, n.mellow, n.haze], [180, 300, 600]);
  assert.equal(hits, 1); assert.ok(!far.haze && !gio.haze);
  assert.ok(slow > 20 && slow < 65 && after > 130, `${slow} then ${after}`);
});

test('a hit knocks the pen away but not the slowness, and rhinos are immune', () => {
  const w = setup('Gio', 16); run(w, 40, (i) => [{ ult: i < 2 }]);
  const p = w.fighters[1]; assert.ok(p.puff);
  run(w, 12, (i) => [{ punch: i < 2 }]); assert.ok(!p.puff && p.mellow && p.haze);
  const v = setup('Gio', 16); v.fighters[1].rhino = 200; v.fighters[1].guard = 2; run(v, 40, (i) => [{ ult: i < 2 }]);
  assert.ok(!v.fighters[1].haze);
});

/** Kai with his phone out, and others standing this far in front of him. */
const watching = (...gaps: number[]) => { const w = createWorld(['Kai', ...(['Mass', 'Seb', 'Deez'] as const).slice(0, gaps.length)], false); w.fighters.forEach((p, i) => Object.assign(p, { x: 300 + (i ? gaps[i - 1] : 0), y: groundAt(300) })); w.fighters[0].phone = PHONE.time; return w; };

test('Kai watches his phone for 6 seconds: no dashing, but he runs, jumps and double jumps as usual, and the wait starts after', () => {
  const w = createWorld(['Kai'], false), p = w.fighters[0], go = (n: number, o: object = {}) => { for (let i = 0; i < n; i++) stepWorld(w, [press(o)]); };
  go(1, { ult: true }); go(20); assert.ok(p.phone > PHONE.time - 20);
  go(1, { dash: true, right: true }); assert.equal(p.dash, 0); go(40, { right: true }); assert.ok(Math.abs(p.vx - 138) < 1);
  go(1, { jump: true }); go(12, { jump: true }); assert.ok(!p.grounded); go(1); go(1, { jump: true }); assert.ok(p.vy < -200 && p.airJumps === 0);
  go(PHONE.time - 95); assert.ok(p.phone > 0 && p.ultWait > 280); go(60); assert.equal(p.phone, 0); assert.ok(p.ultWait > 220);
  go(1, { dash: true }); assert.ok(p.dash > 0);
});

test('anyone near the phone faces it and drifts towards it, from both sides, and nobody further off does', () => {
  const w = watching(60, -60, PHONE.reach + 20), [k, a, b, far] = w.fighters; for (let i = 0; i < 40; i++) stepWorld(w, []);
  assert.equal(a.facing, -1); assert.equal(b.facing, 1); assert.ok(a.x < 332 && a.x > 300 && b.x > 268 && b.x < 300, `${a.x} ${b.x}`); assert.equal(far.x, 300 + PHONE.reach + 20); assert.equal(far.stare, 0); assert.equal(k.x, 300);
  for (let i = 0; i < 120; i++) stepWorld(w, []);
  assert.ok(Math.abs(a.x - 300) > 8 && Math.abs(a.x - 300) < 16);   // drawn up to him, not through him
});

test('they can run or dash out of it, still looking back, and it helps them along towards him', () => {
  const how = (gap: number, right: boolean, dash = false) => { const w = watching(gap), a = w.fighters[1], x = a.x; for (let i = 0; i < 20; i++) stepWorld(w, [NO_INPUT, press({ right, left: !right, dash: dash && i < 2 })]); return { went: a.x - x, a }; };
  const away = how(30, true), back = how(75, false), dashed = how(20, true, true), free = (() => { const w = watching(30); w.fighters[0].phone = 0; const a = w.fighters[1]; for (let i = 0; i < 20; i++) stepWorld(w, [NO_INPUT, press({ right: true })]); return a.x - 330; })();
  assert.ok(away.went > 8 && away.went < free - 10, `${away.went} of ${free}`); assert.equal(away.a.facing, -1); assert.ok(-back.went > free + 10, `${back.went}`); assert.ok(dashed.went > free);
});

test('the phone does nothing to anyone protected, and lets go when he puts it away or is out', () => {
  for (const set of [{ guard: 99 }, { character: 'Deez', rhino: 99 }, { ghost: 99, dash: 9, dashWay: 1 }, { frozen: 99 }] as const) { const w = watching(50); Object.assign(w.fighters[1], set); stepWorld(w, []); assert.equal(w.fighters[1].stare, 0, JSON.stringify(set)); }
  for (const set of [{ phone: 1 }, { gone: 30 }]) { const w = watching(50), a = w.fighters[1]; stepWorld(w, []); assert.equal(a.stare, -1); Object.assign(w.fighters[0], set); stepWorld(w, []); assert.equal(a.stare, 0); const { x } = a; stepWorld(w, []); assert.equal(a.x, x); }
});

/** JP at from, and others this far ahead of him. He uses it at once. */
const slung = (gaps: number[], from = 300, set: (w: World) => void = () => {}) => {
  const w = createWorld(['JP', ...(['Mass', 'Seb', 'Kai', 'Dan'] as const).slice(0, gaps.length)], false);
  w.fighters.forEach((p, i) => { const x = from + (i ? gaps[i - 1] : 0); Object.assign(p, { x, y: groundAt(x) }); }); set(w);
  for (let i = 0; i < ULT_FRAMES.sling.over + SLING.haul + 2; i++) stepWorld(w, [press({ ult: i < 2 })]);
  return w;
};

test('JP grabs the next two ahead, pulls them back and lands between them', () => {
  for (const [a, b] of [[60, 200], [120, 170], [200, 230], [30, 90]]) {
    const w = slung([a, b, 235, -40]), [p, one, two, third, behind] = w.fighters, note = `${a} ${b}: ${[p, one, two].map((f) => Math.round(f.x - 300))}`;
    assert.ok(one.x < p.x && p.x < two.x, note); assert.ok(p.x > 305 && p.ultWait > 230, note);
    for (const [f, was] of [[one, a], [two, b]] as const) assert.ok(f.x < 300 + was && f.x >= 300 + was - SLING.back - 40, note);
    assert.equal(third.x, 535); assert.equal(behind.x, 260); assert.ok(one.stun && two.stun && !p.stun && !p.haul && !p.grab.length);
  }
});

test('with one ahead he lands just past them, and with nobody he barely waits', () => {
  const w = slung([150]), [p, one] = w.fighters; assert.ok(p.x > one.x && p.x - one.x < 30 && one.x < 450 && p.x > 330, `${p.x} ${one.x}`);
  for (const gaps of [[], [-50], [SLING.reach + 40]]) { const v = slung(gaps), [q] = v.fighters; assert.ok(!q.haul && Math.abs(q.x - 300) < 1 && q.ultWait < SLING.miss); if (gaps.length) assert.equal(v.fighters[1].x, 300 + gaps[0]); }
});

test('he reaches past anyone protected, and a hit makes him let go', () => {
  const w = slung([60, 120, 180], 300, (v) => { v.fighters[1].guard = 500; }); assert.equal(w.fighters[1].x, 360); assert.ok(w.fighters[2].x < 420 && w.fighters[3].x < 480);
  const v = createWorld(['JP', 'Mass', 'Seb'], false); v.fighters.forEach((p, i) => Object.assign(p, { x: 300 + i * 70, y: groundAt(300) }));
  for (let i = 0; i < 12; i++) stepWorld(v, [press({ ult: i < 2 })]); assert.equal(v.fighters[0].grab.length, 2);
  applyHit(v.fighters[0], 'punch', 1, -1); for (let i = 0; i < 40; i++) stepWorld(v, []); assert.ok(!v.fighters[0].grab.length && v.fighters[1].x === 370);
});

test('the slingshot never drops anyone in a pit or in a wall, anywhere on the road', () => {
  let n = 0;
  for (let from = 80; from < GOAL_X - 300; from += 23) for (const [a, b] of [[40, 90], [110, 210], [180, 235]]) {
    if ([0, a, b].some((g) => [-12, 0, 12].some((d) => floorAt(from + g + d) === Infinity || floorAt(from + g + d) !== floorAt(from + g)))) continue;
    const w = slung([a, b], from), was = [from, from + a, from + b]; n++;
    for (let i = 0; i < 60; i++) stepWorld(w, []);
    w.fighters.forEach((p, i) => { assert.ok(!p.gone && !p.dropping && p.grounded, `${was} racer ${i} at ${p.x} ${p.y}`); assert.ok(i ? p.x <= was[i] + 1 : p.x >= was[0] - 1, `${was} racer ${i} at ${p.x}`); });
  }
  assert.ok(n > 300, `${n}`);
});

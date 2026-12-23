import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CharacterName } from '../src/game/characters.ts';
import { chance } from '../src/game/chance.ts';
import { BANDITS, BOOST, GHOST, SERVE, SHUT, SNOWBALL, STINK } from '../src/game/goods.ts';
import { SHOPS, ZONES, PITS, floorAt, groundAt, shopLook, spotOf, zoneIndexAt } from '../src/maps/level.ts';
import { NO_INPUT, returnX, type Input } from '../src/game/physics.ts';
import { newPlatforms } from '../src/game/platforms.ts';
import { Listener } from '../src/audio/sounds.ts';
import { raided } from '../src/game/shops.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
const run = (w: World, n: number, input: (i: number) => Partial<Input>[] = () => []) => { for (let i = 0; i < n; i++) stepWorld(w, input(i).map(press)); return w; };
/** A race where the first racer's luck at every shop is good, or at one shop is bad. */
const luck = (bad = -1) => { for (let seed = 1; ; seed++) if (SHOPS.every((_, i) => (chance(seed, 50, 0, i) < BANDITS.odds) === (i === bad))) return seed; };
const GOOD = luck();

/** Changes the luck of a race that has already been set up. */
const reseed = (w: World, seed: number) => { w.seed = seed; w.platforms = newPlatforms(seed); return w; };

const setup = (name: CharacterName = 'Kai', ...gaps: number[]) => {
  const w = createWorld([name, ...gaps.map(() => 'Mass' as const)], false, GOOD);
  [0, ...gaps].forEach((g, i) => { w.fighters[i].x = 120 + g; });
  return w;
};
/** Someone standing at a shop. */
const on = (i: number, seed = GOOD) => { const w = reseed(setup(), seed), s = spotOf(seed, i); Object.assign(w.fighters[0], { x: s.x + s.w / 2, y: s.y }); return w; };

test('every good is sold, spread over the map, and never where a pit drops people back', () => {
  assert.deepEqual([...new Set(SHOPS.map((s) => s.sells))].sort(), ['ghost', 'jump', 'snow']);
  assert.equal(new Set(SHOPS.map((s) => ZONES[zoneIndexAt(s.x)].id)).size, SHOPS.length);
  for (const s of SHOPS) for (const h of PITS) for (const x of [h.x + 1, h.x + h.w - 1]) assert.ok(returnX(x) < s.x || returnX(x) > s.x + 80, `${h.x}`);
});

test('every shop comes in 3 looks at 3 heights, each of which can be climbed with single jumps', () => {
  SHOPS.forEach((s, i) => {
    for (let look = 0; look < 3; look++) {
      let seed = 1; while (shopLook(seed, i) !== look || chance(seed, 50, 0, i) < BANDITS.odds) seed++;
      const w = reseed(setup(), seed), p = w.fighters[0], up = [0, 52, 78][look], to = s.flip ? 'right' : 'left', x = s.flip ? s.x - 24 : s.x + 104;
      const spot = spotOf(seed, i); assert.equal(groundAt(s.x) - spot.y, up);
      Object.assign(p, { x, y: groundAt(x) });
      for (const h of [[], [27], [54]][look]) { run(w, 60, (i) => [{ jump: i < 24 }]); assert.equal(groundAt(x) - p.y, h); }
      if (up) run(w, 60, (i) => [{ jump: i < 24, [to]: i > 6 && i < 34 }]); else run(w, 60, (i) => [{ [to]: i < 28 }]);
      assert.equal(p.y, spot.y, `look ${look} of the shop at ${s.x}`);
      run(w, SERVE + 20); assert.ok(p.boost || p.ghost || p.snow, `look ${look} of the shop at ${s.x}`);
    }
  });
});

test('a sale shuts the shop for 4 seconds for everyone, and those waiting are then served together', () => {
  const w = reseed(setup('Kai', 1, 2, 3), GOOD), s = spotOf(GOOD, 0), [a, b, c, d] = w.fighters;
  w.fighters.forEach((f, i) => Object.assign(f, { x: s.x + 12 + i * 6, y: s.y })); d.x = 300; d.y = groundAt(300);
  b.browse = c.browse = -5;
  run(w, SERVE); assert.ok(a.boost && !b.boost && !c.boost); assert.equal(w.shut[0], SHUT);
  run(w, 200); c.x = 300; c.y = groundAt(300); run(w, 30); Object.assign(c, { x: s.x + 24, y: s.y });
  run(w, SHUT - 231); assert.ok(!b.boost && !c.boost); assert.equal(w.shut[0], 1);
  run(w, 1); assert.ok(b.boost === BOOST.time && c.boost === BOOST.time, 'both, though one came later'); assert.equal(w.shut[0], SHUT);
  run(w, SHUT + 60); assert.equal(w.shut[0], 0); assert.equal(a.served.length, 1);
  assert.ok(!w.shut.some((n, i) => i && n), 'the other shops stay open');
});

test('two people who are ready on the same step both get it', () => {
  const w = reseed(setup('Kai', 1), GOOD), s = spotOf(GOOD, 0); w.fighters.forEach((f, i) => Object.assign(f, { x: s.x + 12 + i * 9, y: s.y }));
  run(w, SERVE); assert.ok(w.fighters.every((f) => f.boost === BOOST.time));
});

test('it takes half a second of standing still, and each shop serves a racer once', () => {
  const w = on(0), p = w.fighters[0];
  run(w, SERVE - 1); assert.ok(!p.boost); run(w, 1); assert.equal(p.boost, BOOST.time);
  run(w, 100); assert.equal(p.boost, BOOST.time - 100); assert.equal(p.served.length, 1);
  const v = on(0); run(v, 80, (i) => [{ left: i % 20 < 10, right: i % 20 >= 10 }]); assert.ok(!v.fighters[0].boost);
});

test('the Movement Boost jumps higher and runs faster by about as much, less on top of an ultimate, and still helps the slowed', () => {
  const go = (name: CharacterName, set: object) => { const w = setup(name), p = w.fighters[0]; Object.assign(p, set); const { x } = p; run(w, 90, () => [{ right: true }]); return p.x - x; };
  const top = (set: object) => { const w = setup(), p = w.fighters[0]; Object.assign(p, set); const { y } = p; let t = y; run(w, 24, () => { t = Math.min(t, p.y); return [{ jump: true }]; }); return y - t; };
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.03, `${a} not ${b}`);
  near(go('Kai', { boost: 600 }) / go('Kai', {}), BOOST.pace);
  near(go('Deez', { boost: 600, rhino: 300 }) / go('Deez', { rhino: 300 }), BOOST.stacked);
  const slowed = go('Kai', { mellow: 300 }), helped = go('Kai', { mellow: 300, boost: 600 });
  near(helped / slowed, BOOST.pace); assert.ok(helped < go('Kai', {}) * 0.6);
  const higher = top({ boost: 600 }) / top({}); assert.ok(higher > 1.15 && Math.abs(higher - BOOST.pace) < 0.05, `${higher}`);
});

test('a ghost dash goes through punches, thrown things and falcons, but is the same dash', () => {
  const dash = (i: number) => ({ right: i < 7, dash: i > 4 && i < 7 });
  const far = (set: object) => { const w = setup(), p = w.fighters[0]; Object.assign(p, set); const { x } = p; run(w, 40, (i) => [dash(i)]); return [p.x - x, p.dashWait]; };
  assert.deepEqual(far({ ghost: GHOST.time }), far({}));
  for (const [ghost, hits] of [[0, 1], [GHOST.time, 0]]) {
    // a punch that lands while the second racer is mid-dash
    const w = setup('Kai', 24), p = w.fighters[1]; Object.assign(p, { ghost, dash: 9, facing: -1, dashWay: -1 });
    w.fighters[0].action = 'punch'; w.fighters[0].actionFrame = 3;
    let n = 0; for (let i = 0; i < 5; i++) { stepWorld(w, []); n += w.hits.length; } assert.equal(n, hits);
    const b = setup('Brad', 40), q = b.fighters[1]; q.ghost = ghost;
    b.projectiles.push({ ...shout(), by: 0 }); q.dash = 8; q.facing = q.dashWay = -1;
    let c = 0; for (let i = 0; i < 7; i++) { stepWorld(b, []); c += b.hits.length; } assert.equal(c, hits);
    const m = setup('Mass', 60), t = m.fighters[1]; t.ghost = ghost;
    m.falcons.push({ id: 1, by: 0, slot: 0, of: 1, to: 1, age: 118, x: t.x, y: t.y }); t.dash = 9;
    run(m, 6); assert.equal(t.gone > 0, !ghost);
  }
  // and only during the dash
  const w = setup('Kai', 24); w.fighters[1].ghost = GHOST.time; let n = 0;
  for (let i = 0; i < 20; i++) { stepWorld(w, [press({ punch: i < 2 })]); n += w.hits.length; } assert.equal(n, 1);
});
/** One of Brad's, already in the air just short of someone 40 away. */
function shout() { const w = setup('Brad'); run(w, 12, (i) => [{ ult: i < 2 }]); return { ...w.projectiles[0], x: 138 }; }

test('buying and ghosting are heard', () => {
  const w = on(SHOPS.findIndex((s) => s.sells === 'ghost')), l = new Listener(), all: string[] = [];
  l.hear(w, 0, () => 0);
  for (let i = 0; i < 90; i++) { stepWorld(w, [press({ dash: i > 55 && i < 58 })]); all.push(...l.hear(w, 0, () => 0).map((h) => h.name)); }
  assert.deepEqual(all.filter((n) => n.startsWith('shops')), ['shops/browse', 'shops/ghost-dash', 'shops/shut', 'shops/ghosting']);
});

test('falling in a pit beside a house lands back on the road', () => {
  const w = setup(), p = w.fighters[0]; Object.assign(p, { x: 1440, y: groundAt(1440) + 40, grounded: false });
  run(w, 200); assert.equal(p.y, groundAt(p.x)); assert.ok(!p.boost && !p.served.length);
});

// ---- Snowballs ----

const thrower = (name: CharacterName = 'Kai', ...gaps: number[]) => { const w = setup(name, ...gaps); w.fighters[0].snow = true; return w; };
const tap = (i: number) => [{ punch: i < 2 }];

test('a snowball freezes the first person it meets for 3 seconds, where they are, and they come back safe for a moment', () => {
  const w = thrower('Kai', 90, 130), [, p, behind] = w.fighters; let n = 0, x = 0, hits = 0;
  for (let i = 0; i < 260; i++) {
    stepWorld(w, [...tap(i), { left: true }, {}].map(press)); hits += w.hits.length;
    if (p.frozen) { x ||= p.x; assert.equal(p.x, x); n++; }
    if (n && !p.frozen && p.guard) assert.ok(p.guard <= SNOWBALL.guard);
  }
  assert.equal(n, 180); assert.equal(hits, 1); assert.ok(p.x < x - 50 && !behind.frozen);
});

test('someone frozen in mid-air hangs there, then drops', () => {
  const w = thrower('Kai', 30), p = w.fighters[1]; Object.assign(p, { y: p.y - 10, vy: -100, grounded: false });
  run(w, 30, tap); assert.ok(p.frozen); const { y } = p;
  assert.ok(y < groundAt(p.x) - 5); run(w, 100); assert.equal(p.y, y);
  run(w, 110); assert.equal(p.y, groundAt(p.x)); assert.ok(p.grounded && !p.frozen);
});

test('one every 3 seconds, a plain punch in between, and charging still charges', () => {
  const w = thrower(), p = w.fighters[0]; let thrown = 0, punched = 0, was = 'none';
  for (let i = 0; i < 540; i++) { stepWorld(w, [press({ punch: i % 30 < 2 })]); if (p.action !== was) { if (p.action === 'throw') thrown++; if (p.action === 'punch') punched++; } was = p.action; }
  assert.equal(thrown, 3); assert.equal(punched, 15);
  const v = thrower(); run(v, 38, (i) => [{ punch: i < 36 }]); assert.equal(v.fighters[0].action, 'punch'); assert.ok(!v.projectiles.length);
});

test('it is kept for the race, but not used as the star or the rhino', () => {
  const w = on(SHOPS.findIndex((s) => s.sells === 'snow')), p = w.fighters[0];
  run(w, SERVE); assert.ok(p.snow); run(w, 1500); assert.ok(p.snow);
  Object.assign(p, { x: 1440, y: groundAt(1440) + 40, grounded: false }); run(w, 250); assert.ok(p.snow && p.grounded);
  for (const [name, mode] of [['Seb', 'hoops'], ['Deez', 'rhino']] as const) {
    const v = thrower(name); v.fighters[0][mode] = 200;
    run(v, 30, tap); assert.ok(!v.projectiles.length && !v.fighters[0].thrown);
    v.fighters[0][mode] = 0; run(v, 10); run(v, 12, tap); assert.equal(v.projectiles[0]?.kind, 'snow');
  }
});

test('a hit breaks the ice early, and dashing through as a ghost or being a rhino avoids it', () => {
  const w = thrower('Kai', 20), p = w.fighters[1]; run(w, 40, tap); assert.ok(p.frozen);
  run(w, 14, tap); assert.ok(!p.frozen && (p.stun || p.guard));
  for (const set of [{ ghost: 500, dash: 9, facing: -1 as const, dashWay: -1 as const }, { rhino: 200, guard: 2 }]) {
    const v = thrower('Kai', 40), q = v.fighters[1]; v.projectiles.push({ id: 7, kind: 'snow', by: 0, x: 140, y: q.y - 15, dir: 1, age: 0, gone: 0, back: false, struck: [] });
    Object.assign(q, set); run(v, 8); assert.ok(!q.frozen);
  }
});

test('a race with snow in the air survives being sent', () => {
  const a = thrower('Kai', 90); run(a, 12, tap); assert.equal(a.projectiles.length, 1);
  const b = JSON.parse(JSON.stringify(a)) as World; run(a, 200); run(b, 200); assert.deepEqual(b, a);
});

test('throwing, freezing and thawing are heard', () => {
  const w = thrower('Kai', 60), l = new Listener(), all: string[] = []; l.hear(w, 0, () => 0);
  for (let i = 0; i < 240; i++) { stepWorld(w, tap(i).map(press)); all.push(...l.hear(w, 0, () => 0).map((h) => h.name)); }
  assert.deepEqual(all.filter((n) => n.startsWith('shops')).sort(), ['shops/frozen', 'shops/splat', 'shops/thaw', 'shops/throw']);
});

// ---- Zyn Bandits ----

/** Someone who has just bought from a shop with bad luck. */
const busted = (i: number) => { const w = on(i, luck(i)); run(w, SERVE); return w; };
/** Puts them just before a border, on firm ground, and walks them over it. */
const cross = (w: World, zone: number, n = 60) => {
  const p = w.fighters[0]; let x = ZONES[zone].x - 12; while (floorAt(x) === Infinity || floorAt(x - 8) === Infinity) x--;
  Object.assign(p, { x, y: groundAt(x), vx: 0, vy: 0, grounded: true, dash: 0 });
  let searched = 0; for (let i = 0; i < n; i++) { stepWorld(w, [press({ right: !searched, jump: i < 20 })]); if (p.search) searched++; } return searched;
};

test('about 1 purchase in 10 is a police station, at every shop and for every racer', () => {
  let bad = 0, all = 0;
  for (let seed = 1; seed <= 400; seed++) SHOPS.forEach((_, i) => {
    const w = setup(), p = w.fighters[0]; reseed(w, seed * 7919); const at = spotOf(w.seed, i); Object.assign(p, { x: at.x + 20, y: at.y, browse: SERVE - 1 }); run(w, 1); all++; if (p.raid) bad++;
    assert.equal(!!p.raid, !(p.boost || p.ghost || p.snow));
  });
  assert.ok(Math.abs(bad / all - 0.1) < 0.025, `${bad} of ${all}`);
});

test('the shop is a police station while it is shut, and people served together are caught together', () => {
  const w = busted(0), [p] = w.fighters; assert.ok(raided(w.fighters, 0) && !raided(w.fighters, 1)); assert.equal(p.checks, 2); assert.equal(w.shut[0], SHUT);
  run(w, SHUT - 1); assert.ok(raided(w.fighters, 0)); run(w, 1); assert.ok(!raided(w.fighters, 0) && !w.shut[0]); assert.equal(p.checks, 2);
  const seed = luck(0), two = createWorld(['Kai', 'Mass'], false, seed), s = spotOf(seed, 0); two.fighters.forEach((f, i) => Object.assign(f, { x: s.x + 12 + i * 9, y: s.y }));
  run(two, SERVE); assert.ok(two.fighters.every((f) => f.raid && f.checks === 2 && !f.boost));
});

test('border patrol takes 3 seconds at each of the next 2 borders, then lets them be', () => {
  const w = busted(0), p = w.fighters[0];
  assert.equal(cross(w, 1, 300), BANDITS.search); assert.equal(p.checks, 1);
  assert.equal(cross(w, 1, 200), 0, 'the same border again is free');
  assert.equal(cross(w, 2, 300), BANDITS.search); assert.equal(p.checks, 0);
  assert.equal(cross(w, 3, 200), 0);
  const free = on(0); run(free, SERVE); assert.equal(cross(free, 1, 200), 0);
});

test('there are never more searches owed than borders left', () => {
  SHOPS.forEach((s, i) => assert.equal(busted(i).fighters[0].checks, Math.min(2, ZONES.length - 1 - zoneIndexAt(s.x))));
});

test('nobody can be hit during a search, a rhino is stopped only once it calms down, and pits do not clear the record', () => {
  const w = setup('Kai', 20), [a, p] = w.fighters; p.search = 100; a.facing = 1;
  let n = 0; for (let i = 0; i < 60; i++) { stepWorld(w, [press({ punch: i % 20 < 2 })]); n += w.hits.length; } assert.equal(n, 0); assert.equal(p.search, 40);
  const v = setup('Deez'), d = v.fighters[0]; Object.assign(d, { checks: 1, zone: 0, x: 1560, y: groundAt(1560), rhino: 20 });
  run(v, 10); assert.ok(!d.search); run(v, 15); assert.ok(d.search);
  const f = setup(), q = f.fighters[0]; Object.assign(q, { checks: 2, x: 1440, y: groundAt(1440) + 40, grounded: false }); run(f, 200); assert.equal(q.checks, 2);
});

test('the raid and the search are heard, and survive being sent', () => {
  const w = on(0, luck(0)), l = new Listener(), all: string[] = []; l.hear(w, 0, () => 0);
  const listen = (n: number, right = false) => { for (let i = 0; i < n; i++) { stepWorld(w, [press({ right })]); all.push(...l.hear(w, 0, () => 0).map((h) => h.name)); } };
  listen(60); Object.assign(w.fighters[0], { x: 1560, y: groundAt(1560) }); listen(90);
  const copy = JSON.parse(JSON.stringify(w)) as World; listen(110); run(copy, 110); assert.deepEqual(copy.fighters, w.fighters);
  const shop = all.filter((n) => n.startsWith('shops'));
  assert.deepEqual([...new Set(shop)], ['shops/browse', 'shops/busted', 'shops/shut', 'shops/whistle', 'shops/pat', 'shops/move-along']); assert.ok(shop.filter((n) => n === 'shops/pat').length > 8);
});

// ---- The smell of coming last ----

/** A race where the first racer is smelled at this shop or not, with the police there or not. */
const nose = (i: number, smelled: boolean, police = false, look = -1) => { for (let seed = 1; ; seed++) if ((chance(seed, 70, 0, i) < STINK.odds) === smelled && (chance(seed, 50, 0, i) < BANDITS.odds) === police && (look < 0 || shopLook(seed, i) === look)) return seed; };
const smelly = (i: number, seed: number) => { const w = on(i, seed); w.fighters[0].losses = 1; return w; };

test('a smelly racer is thrown out of any shop in a quarter of a second, lands on the road behind, and is not let back in', () => {
  SHOPS.forEach((_, i) => { for (const look of [0, 1, 2]) {
    const w = smelly(i, nose(i, true, false, look)), p = w.fighters[0], x = p.x, y = p.y;
    run(w, STINK.notice - 1); assert.ok(!p.stun);
    run(w, 1); assert.ok(p.stun && p.vx < 0 && p.vy < 0); assert.deepEqual([p.denied, p.served, w.shut[i]], [[i], [], 0], 'and the shop stays open');
    run(w, 90); assert.ok(p.grounded && !p.gone && !p.stun && p.x < x - 20 && p.x > x - 160, `${i} ${look}: ${p.x - x}`);
    Object.assign(p, { x, y, vx: 0, vy: 0, grounded: true }); run(w, SERVE * 3); assert.ok(!p.boost && !p.ghost && !p.snow && !p.served.length && p.denied.length === 1);
  } });
});

test('someone else at the counter is still served, straight away', () => {
  const seed = nose(0, true), w = reseed(setup('Kai', 1), seed), s = spotOf(seed, 0), [a, b] = w.fighters;
  a.losses = 2; for (const f of w.fighters) Object.assign(f, { x: s.x + 20 + (f === b ? 14 : 0), y: s.y });
  run(w, SERVE); assert.ok(a.denied.length && b.served.length && w.shut[0] === SHUT);
});

test('nobody minds a racer who did not come last, who is a rhino or a star, or whose luck is in', () => {
  for (const [set, smelled] of [[{ losses: 0 }, true], [{ character: 'Deez', rhino: 200 }, true], [{ character: 'Seb', hoops: 200 }, true], [{ losses: 3 }, false]] as const) {
    const w = smelly(0, nose(0, smelled)), p = w.fighters[0]; Object.assign(p, set); run(w, SERVE); assert.ok(p.served.length && !p.denied.length, JSON.stringify(set));
  }
});

test('about 1 smelly visit in 10 ends at the door, however many races they have lost', () => {
  for (const losses of [1, 5]) {
    let out = 0, all = 0;
    for (let seed = 1; seed <= 400; seed++) SHOPS.forEach((_, i) => { const w = smelly(i, seed * 7919), p = w.fighters[0]; p.losses = losses; p.browse = STINK.notice - 1; run(w, 1); all++; out += p.denied.length; });
    assert.ok(Math.abs(out / all - 0.09) < 0.025, `${out} of ${all}`);
  }
});

test('with the police it takes the full wait: they appear, hold on for a moment, then throw the racer out', () => {
  const w = smelly(0, nose(0, true, true)), p = w.fighters[0], x = p.x;
  run(w, SERVE - 1); assert.ok(!p.raid && !p.stun);
  run(w, 1); assert.ok(p.raid && p.evict && raided(w.fighters, 0) && !p.denied.length);
  run(w, STINK.hold - 1, () => [{ left: true, jump: true }]); assert.equal(p.x, x, 'no getting away');
  run(w, 1); assert.ok(p.stun && p.vx < 0 && raided(w.fighters, 0)); assert.equal(p.checks, 2, 'and still wanted');
  run(w, 90); assert.ok(p.grounded && p.x < x - 20);
});
